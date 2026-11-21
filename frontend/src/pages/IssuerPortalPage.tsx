import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { Link } from "react-router";

import AddressLink from "../components/AddressLink";
import SecretBundlePanel from "../components/SecretBundlePanel";
import TxStatus from "../components/TxStatus";
import { CHAIN, DEPLOYMENT, explorerTxUrl } from "../config";
import { getRegistry } from "../lib/contracts";
import { contractErrorMessage } from "../lib/errors";
import { credentialNoError, formatDate, formatDateTime, normalizeCredentialNo } from "../lib/format";
import { ipfsUrl } from "../lib/ipfs";
import { ISSUANCE_STEP_LABEL, prepareIssuance, type IssuanceStep, type PreparedIssuance } from "../lib/issuance";
import {
  MAX_UPLOAD_MB,
  REASON_MAX_LENGTH,
  acceptsTranscript,
  credentialIdFromReceipt,
  emptyDraft,
  revocationReasonError,
  toIssuanceForm,
  todayInVietnam,
  validateDraft,
  verifierUrl,
  type IssueDraft,
} from "../lib/issuerPortal";
import { useTx } from "../lib/tx";
import {
  ALLOWED_CREDENTIAL_TYPES,
  CREDENTIAL_STATUS_LABEL,
  CREDENTIAL_TYPE_LABEL,
  CredentialStatus,
  CredentialType,
  ISSUER_TYPE_LABEL,
  parseCredential,
  parseIssuer,
  type Credential,
  type Issuer,
  type IssuerType,
} from "../lib/types";
import { shortenAddress, useWallet } from "../lib/wallet";

/**
 * Issuer Portal (Tiêu chí 1 + 2) · Phụ trách: Bằng (PB-4, gồm cả phần form/thu hồi của LH-3, LH-4)
 * Trường học / doanh nghiệp đã được định danh phát hành và quản lý chứng chỉ:
 *  - “Ký xác nhận”: form → băm CCCD/GPA, mã hóa bảng điểm, upload IPFS, metadata (prepareIssuance — lib/issuance.ts)
 *    → MetaMask ký issueCredential() → hợp đồng mint SBT vào ví người nhận trong cùng giao dịch
 *    → “Gói bí mật” (salt + khóa bảng điểm) dạng QR / JSON để giao cho người nhận.
 *  - “Chứng chỉ đã phát hành”: getCredentialsByIssuer() + trạng thái; thu hồi kèm lý do → revokeCredential().
 *    Đơn vị đã bị gỡ quyền vẫn xem và thu hồi được chứng chỉ của chính mình (đúng logic hợp đồng).
 */

type Load<T> = { state: "loading" } | { state: "ok"; data: T } | { state: "error"; message: string };

interface IssuerProfile {
  issuer: Issuer;
  /** isTrustedIssuer(): đang hoạt động và còn ISSUER_ROLE */
  trusted: boolean;
}

export default function IssuerPortalPage() {
  const wallet = useWallet();
  const [profile, setProfile] = useState<{ address: string; load: Load<IssuerProfile> } | null>(null);
  const [profileToken, setProfileToken] = useState(0);
  const [issuedToken, setIssuedToken] = useState(0);
  const reloadIssued = useCallback(() => setIssuedToken((n) => n + 1), []);
  // Kết quả vừa phát hành giữ ở cấp trang: đổi tài khoản / mạng trong MetaMask (VD sang ví sinh viên để xem SBT)
  // không làm mất gói bí mật chưa kịp tải về.
  const [issued, setIssued] = useState<IssuedResult | null>(null);
  const handleIssued = useCallback(
    (result: IssuedResult) => {
      setIssued(result);
      reloadIssued();
    },
    [reloadIssued],
  );

  // Gói bí mật chỉ hiện một lần → trình duyệt hỏi lại nếu đóng / tải lại tab khi đang hiển thị
  useEffect(() => {
    if (!issued) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [issued]);

  // Ví đang kết nối có phải đơn vị phát hành không — đọc qua RPC chỉ-đọc
  useEffect(() => {
    const address = wallet.address;
    if (!address) return;
    let cancelled = false;
    loadProfile(address)
      .then((data) => {
        if (!cancelled) setProfile({ address, load: { state: "ok", data } });
      })
      .catch((err: unknown) => {
        if (!cancelled) setProfile({ address, load: { state: "error", message: contractErrorMessage(err) } });
      });
    return () => {
      cancelled = true;
    };
  }, [wallet.address, profileToken]);

  const load = wallet.address && profile?.address === wallet.address ? profile.load : null;
  const info = load?.state === "ok" ? load.data : null;
  const canIssue = info?.trusted === true && wallet.isCorrectChain;

  return (
    <>
      <h1>Issuer Portal</h1>
      <p className="lead">
        Dành cho trường học / doanh nghiệp đã được định danh. Mỗi chứng chỉ được ghi lên blockchain và mint thành
        Soulbound Token vào ví người nhận ngay trong cùng một giao dịch.
      </p>

      <IssuerAccess
        address={wallet.address}
        load={load}
        isCorrectChain={wallet.isCorrectChain}
        onRetry={() => setProfileToken((n) => n + 1)}
      />

      {issued ? (
        <section className="card" aria-labelledby="issued-result-title">
          <h3 id="issued-result-title">Chứng chỉ vừa phát hành</h3>
          <IssuedResultPanel result={issued} onNew={() => setIssued(null)} />
        </section>
      ) : (
        canIssue &&
        info && (
          <section className="card" aria-labelledby="issue-title">
            <h3 id="issue-title">Phát hành chứng chỉ mới</h3>
            <IssueForm key={info.issuer.account} issuer={info.issuer} onIssued={handleIssued} />
          </section>
        )
      )}

      {info && info.issuer.registeredAt > 0 && (
        <IssuedCredentials
          key={info.issuer.account}
          issuer={info.issuer}
          canRevoke={wallet.isCorrectChain}
          reloadToken={issuedToken}
          onChanged={reloadIssued}
        />
      )}
    </>
  );
}

async function loadProfile(address: string): Promise<IssuerProfile> {
  const registry = getRegistry();
  const [raw, trusted] = await Promise.all([registry.getIssuer(address), registry.isTrustedIssuer(address)]);
  return { issuer: parseIssuer(address, raw), trusted };
}

function allowedLabels(issuerType: IssuerType): string {
  return ALLOWED_CREDENTIAL_TYPES[issuerType].map((t) => CREDENTIAL_TYPE_LABEL[t]).join(", ");
}

function IssuerAccess({
  address,
  load,
  isCorrectChain,
  onRetry,
}: {
  address: string | null;
  load: Load<IssuerProfile> | null;
  isCorrectChain: boolean;
  onRetry: () => void;
}) {
  if (!address) {
    return (
      <p className="notice">
        Kết nối ví MetaMask của trường / doanh nghiệp (nút “Kết nối ví” góc trên bên phải) để phát hành và quản lý
        chứng chỉ.
      </p>
    );
  }
  const short = <code>{shortenAddress(address)}</code>;
  if (!load || load.state === "loading") return <p className="notice">Đang kiểm tra ví {short}…</p>;
  if (load.state === "error") {
    return (
      <div className="notice warn">
        <p>
          Không kiểm tra được ví {short}: {load.message}
        </p>
        <button type="button" className="btn-link" onClick={onRetry}>
          Thử lại
        </button>
      </div>
    );
  }

  const { issuer, trusted } = load.data;
  if (issuer.registeredAt === 0) {
    return (
      <p className="notice">
        Ví {short} chưa được định danh là đơn vị phát hành. Gửi địa chỉ ví này cho quản trị viên để được thêm ở trang{" "}
        <Link to="/admin">Quản trị</Link>.
      </p>
    );
  }
  if (!trusted) {
    return (
      <p className="notice warn">
        Đơn vị “{issuer.name}” (ví {short}) đã bị gỡ quyền phát hành: không phát hành chứng chỉ mới được, nhưng vẫn xem
        và thu hồi được các chứng chỉ đã cấp.
      </p>
    );
  }
  if (!isCorrectChain) {
    return (
      <p className="notice warn">
        Ví {short} đang ở sai mạng. Bấm “Sai mạng — đổi mạng” trên thanh trên cùng để chuyển sang {CHAIN.name}.
      </p>
    );
  }
  return (
    <p className="notice ok">
      Đơn vị phát hành: <strong>{issuer.name}</strong> · {ISSUER_TYPE_LABEL[issuer.issuerType]} · ví {short} · được
      cấp: {allowedLabels(issuer.issuerType)}.
    </p>
  );
}

// ─────────────────────────────── Phát hành ───────────────────────────────

type ProgressStep = "checking" | IssuanceStep | "signing";

const STEP_LABEL: Record<ProgressStep, string> = {
  checking: "Kiểm tra số hiệu chưa được dùng trên blockchain",
  ...ISSUANCE_STEP_LABEL,
  signing: "Ký giao dịch issueCredential trên MetaMask (mint SBT vào ví người nhận)",
};

type Phase = { kind: "editing" } | { kind: "working"; step: ProgressStep };

interface IssuedResult {
  prepared: PreparedIssuance;
  /** null nếu không đọc được event CredentialIssued (hiếm) — chứng chỉ vẫn đã được phát hành */
  credentialId: bigint | null;
  holderName: string;
  txHash: string;
  blockNumber: number;
}

function usedNoMessage(credentialNo: string): string {
  return `Số hiệu ${credentialNo} đã được dùng. Mỗi số hiệu chỉ phát hành được một lần.`;
}

function nextDay(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

function IssueForm({ issuer, onIssued }: { issuer: Issuer; onIssued: (result: IssuedResult) => void }) {
  const wallet = useWallet();
  const tx = useTx();
  const today = todayInVietnam();
  const [draft, setDraft] = useState<IssueDraft>(() => emptyDraft(issuer, today));
  const [submitted, setSubmitted] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: "editing" });
  const [prepareError, setPrepareError] = useState<string | null>(null);
  // Đã băm + upload xong nhưng ký lỗi / bị từ chối → bấm lại chỉ cần ký, không upload lại
  const [prepared, setPrepared] = useState<PreparedIssuance | null>(null);
  const documentInput = useRef<HTMLInputElement>(null);
  const transcriptInput = useRef<HTMLInputElement>(null);

  const credentialNo = normalizeCredentialNo(draft.credentialNo);
  const noUsed = useCredentialNoUsed(credentialNo);
  const errors = validateDraft(draft, { issuerType: issuer.issuerType, today });
  if (!errors.credentialNo && noUsed) errors.credentialNo = usedNoMessage(credentialNo);
  const isDegree = draft.credentialType === CredentialType.Degree;
  const isWork = draft.credentialType === CredentialType.WorkExperience;
  const withTranscript = acceptsTranscript(draft.credentialType);

  /** Lỗi hiện sau lần bấm gửi đầu tiên; riêng số hiệu đã dùng thì báo ngay khi gõ. */
  function errorOf(key: keyof IssueDraft): string | undefined {
    return submitted || (key === "credentialNo" && noUsed) ? errors[key] : undefined;
  }

  function update<K extends keyof IssueDraft>(key: K, value: IssueDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setPrepared(null); // dữ liệu đổi → phải băm / upload lại
    setPrepareError(null);
    if (tx.state.status !== "idle") tx.reset();
  }

  function clearForm() {
    setDraft(emptyDraft(issuer, todayInVietnam()));
    setSubmitted(false);
    setPrepared(null);
    setPrepareError(null);
    tx.reset();
    if (documentInput.current) documentInput.current.value = "";
    if (transcriptInput.current) transcriptInput.current.value = "";
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length > 0) {
      const form = e.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setPrepareError(null);
    tx.reset();

    let ready = prepared;
    if (!ready) {
      try {
        setPhase({ kind: "working", step: "checking" });
        // Kiểm tra lại ngay trước khi upload để không đẩy file lên IPFS vô ích
        if (await getRegistry().isCredentialNoUsed(credentialNo)) throw new Error(usedNoMessage(credentialNo));
        ready = await prepareIssuance(toIssuanceForm(draft, issuer, window.location.origin), (step) =>
          setPhase({ kind: "working", step }),
        );
        setPrepared(ready);
      } catch (err) {
        setPhase({ kind: "editing" });
        setPrepareError(contractErrorMessage(err));
        return;
      }
    }

    const request = ready.request;
    setPhase({ kind: "working", step: "signing" });
    const receipt = await tx.run(`Phát hành chứng chỉ ${request.credentialNo}`, () =>
      getRegistry(wallet.requireSigner()).issueCredential(request),
    );
    setPhase({ kind: "editing" });
    if (!receipt) return; // thông báo lỗi nằm trong tx.state; giữ `prepared` để ký lại
    setPrepared(null);
    onIssued({
      prepared: ready,
      credentialId: credentialIdFromReceipt(receipt, DEPLOYMENT?.CredentialRegistry),
      holderName: draft.holderName.trim(),
      txHash: receipt.hash,
      blockNumber: receipt.blockNumber,
    });
  }

  const busy = phase.kind === "working";
  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <fieldset className="form" disabled={busy}>
        <h4 className="form-section">Người nhận</h4>
        <TextField
          id="holder-address"
          label="Địa chỉ ví người nhận"
          wide
          placeholder="0x…"
          value={draft.holderAddress}
          onChange={(v) => update("holderAddress", v)}
          error={errorOf("holderAddress")}
          hint="Ví MetaMask của người nhận. Soulbound Token được mint vào ví này và không chuyển nhượng được."
        />
        <TextField
          id="holder-name"
          label="Họ tên người nhận"
          placeholder="VD: Nguyễn Văn A"
          value={draft.holderName}
          onChange={(v) => update("holderName", v)}
          error={errorOf("holderName")}
          hint="Ghi trong metadata công khai trên IPFS."
        />
        <TextField
          id="citizen-id"
          label="Số CCCD"
          inputMode="numeric"
          placeholder="12 chữ số"
          value={draft.citizenId}
          onChange={(v) => update("citizenId", v)}
          error={errorOf("citizenId")}
          hint="Chỉ mã băm có salt được ghi lên blockchain; số CCCD không rời trình duyệt."
        />

        <h4 className="form-section">Văn bằng / chứng chỉ</h4>
        <div className="field">
          <label htmlFor="credential-type">Loại</label>
          <select
            id="credential-type"
            value={draft.credentialType}
            onChange={(e) => {
              const type = Number(e.target.value) as CredentialType;
              update("credentialType", type);
              if (!acceptsTranscript(type)) update("transcriptFile", null);
            }}
            aria-invalid={errorOf("credentialType") ? true : undefined}
            aria-describedby="credential-type-msg"
          >
            {ALLOWED_CREDENTIAL_TYPES[issuer.issuerType].map((t) => (
              <option key={t} value={t}>
                {CREDENTIAL_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
          <FieldMessage
            id="credential-type-msg"
            error={errorOf("credentialType")}
            hint={`${ISSUER_TYPE_LABEL[issuer.issuerType]} được cấp: ${allowedLabels(issuer.issuerType)}.`}
          />
        </div>
        <TextField
          id="credential-no"
          label="Số hiệu"
          placeholder="VD: UIT-2026-HTTT-000123"
          value={draft.credentialNo}
          onChange={(v) => update("credentialNo", v)}
          error={errorOf("credentialNo")}
          hint={
            credentialNo && credentialNo !== draft.credentialNo ? (
              <>
                Ghi lên blockchain dạng chuẩn hóa: <code>{credentialNo}</code>
              </>
            ) : (
              "Mã duy nhất in trên văn bằng, dùng để xác thực. Tự bỏ khoảng trắng thừa và viết hoa."
            )
          }
        />
        <TextField
          id="credential-title"
          label="Tên văn bằng / chứng chỉ"
          wide
          placeholder={isWork ? "VD: Xác nhận kinh nghiệm làm việc" : "VD: Bằng Kỹ sư Hệ thống thông tin"}
          value={draft.title}
          onChange={(v) => update("title", v)}
          error={errorOf("title")}
        />
        <TextField
          id="issue-date"
          type="date"
          label="Ngày cấp"
          max={today}
          value={draft.issueDate}
          onChange={(v) => update("issueDate", v)}
          error={errorOf("issueDate")}
        />
        <TextField
          id="expiry-date"
          type="date"
          label="Ngày hết hạn"
          optional
          min={nextDay(today)}
          value={draft.expiryDate}
          onChange={(v) => update("expiryDate", v)}
          error={errorOf("expiryDate")}
          hint="Bỏ trống = vô thời hạn (thường dùng cho bằng tốt nghiệp)."
        />

        {isDegree && (
          <>
            <h4 className="form-section">Thông tin tốt nghiệp</h4>
            <TextField
              id="institution"
              label="Tên trường"
              wide
              value={draft.institution}
              onChange={(v) => update("institution", v)}
              error={errorOf("institution")}
            />
            <TextField
              id="major"
              label="Ngành học"
              placeholder="VD: Hệ thống thông tin"
              value={draft.major}
              onChange={(v) => update("major", v)}
              error={errorOf("major")}
            />
            <TextField
              id="degree-level"
              label="Trình độ"
              optional
              placeholder="VD: Kỹ sư, Cử nhân, Thạc sĩ"
              value={draft.degreeLevel}
              onChange={(v) => update("degreeLevel", v)}
              error={errorOf("degreeLevel")}
            />
            <TextField
              id="graduation-year"
              label="Năm tốt nghiệp"
              inputMode="numeric"
              value={draft.graduationYear}
              onChange={(v) => update("graduationYear", v)}
              error={errorOf("graduationYear")}
            />
            <div className="field">
              <FieldLabel htmlFor="gpa" label="GPA" optional />
              <div className="field-row">
                <input
                  id="gpa"
                  type="text"
                  inputMode="decimal"
                  placeholder="VD: 3.45"
                  autoComplete="off"
                  value={draft.gpa}
                  onChange={(e) => update("gpa", e.target.value)}
                  aria-invalid={errorOf("gpa") ? true : undefined}
                  aria-describedby="gpa-msg"
                />
                <select
                  aria-label="Thang điểm GPA"
                  value={draft.gpaScale}
                  onChange={(e) => update("gpaScale", Number(e.target.value) === 10 ? 10 : 4)}
                >
                  <option value={4}>thang 4</option>
                  <option value={10}>thang 10</option>
                </select>
              </div>
              <FieldMessage
                id="gpa-msg"
                error={errorOf("gpa")}
                hint="Chỉ mã băm có salt được ghi lên blockchain; nhà tuyển dụng đối chiếu được khi người nhận chia sẻ salt."
              />
            </div>
          </>
        )}

        {isWork && (
          <>
            <h4 className="form-section">Thông tin công việc</h4>
            <TextField
              id="position"
              label="Vị trí công việc"
              placeholder="VD: Kỹ sư phần mềm"
              value={draft.position}
              onChange={(v) => update("position", v)}
              error={errorOf("position")}
            />
            <TextField
              id="department"
              label="Phòng ban"
              optional
              value={draft.department}
              onChange={(v) => update("department", v)}
              error={errorOf("department")}
            />
            <TextField
              id="start-date"
              type="date"
              label="Ngày bắt đầu"
              max={today}
              value={draft.startDate}
              onChange={(v) => update("startDate", v)}
              error={errorOf("startDate")}
            />
            <TextField
              id="end-date"
              type="date"
              label="Ngày kết thúc"
              optional
              value={draft.endDate}
              onChange={(v) => update("endDate", v)}
              error={errorOf("endDate")}
              hint="Bỏ trống nếu người lao động vẫn đang làm việc."
            />
          </>
        )}

        <h4 className="form-section">Tệp đính kèm</h4>
        <FileField
          id="document-file"
          label="File bằng / chứng chỉ gốc"
          accept="application/pdf,image/png,image/jpeg"
          inputRef={documentInput}
          onChange={(file) => update("documentFile", file)}
          error={errorOf("documentFile")}
          hint={`PDF, PNG hoặc JPG, tối đa ${MAX_UPLOAD_MB} MB. File công khai trên IPFS; SHA-256 của file được ghi lên blockchain để phát hiện chỉnh sửa.`}
        />
        {withTranscript && (
          <FileField
            id="transcript-file"
            label="Bảng điểm"
            optional
            accept="application/pdf"
            inputRef={transcriptInput}
            onChange={(file) => update("transcriptFile", file)}
            error={errorOf("transcriptFile")}
            hint="PDF. Được mã hóa AES-GCM ngay trên trình duyệt trước khi upload; khóa giải mã nằm trong gói bí mật."
          />
        )}

        <div className="actions">
          <button type="submit" className="btn">
            {busy ? "Đang xử lý…" : prepared ? "Ký lại trên MetaMask" : "Ký xác nhận & phát hành"}
          </button>
          <button type="button" className="btn-link" onClick={clearForm}>
            Xóa form
          </button>
        </div>
        {phase.kind === "working" && (
          <IssueProgress current={phase.step} withTranscript={withTranscript && draft.transcriptFile !== null} />
        )}
        {prepareError && (
          <p className="notice error wide" role="alert">
            {prepareError}
          </p>
        )}
        {prepared && !busy && (
          <p className="field-hint wide">
            File và metadata đã nằm trên IPFS. Bấm “Ký lại trên MetaMask” để gửi giao dịch mà không phải upload lại.
          </p>
        )}
        <TxStatus state={tx.state} />
      </fieldset>
    </form>
  );
}

/** Số hiệu (đã chuẩn hóa) đã có trên chain chưa — hỏi hợp đồng sau khi ngừng gõ 400 ms; null = chưa biết. */
function useCredentialNoUsed(credentialNo: string): boolean | null {
  const [check, setCheck] = useState<{ credentialNo: string; used: boolean } | null>(null);
  useEffect(() => {
    if (credentialNoError(credentialNo)) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      getRegistry()
        .isCredentialNoUsed(credentialNo)
        .then((used: boolean) => {
          if (!cancelled) setCheck({ credentialNo, used });
        })
        .catch(() => {
          // bỏ qua: số hiệu được kiểm tra lại trước khi upload và hợp đồng vẫn chặn trùng
        });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [credentialNo]);
  return check?.credentialNo === credentialNo ? check.used : null;
}

function IssueProgress({ current, withTranscript }: { current: ProgressStep; withTranscript: boolean }) {
  const steps: ProgressStep[] = [
    "checking",
    "hashing",
    ...(withTranscript ? (["encrypting"] as const) : []),
    "uploading-document",
    ...(withTranscript ? (["uploading-transcript"] as const) : []),
    "uploading-metadata",
    "signing",
  ];
  const index = steps.indexOf(current);
  return (
    <ol className="steps wide" aria-label="Tiến trình phát hành">
      {steps.map((step, i) => (
        <li
          key={step}
          className={i < index ? "done" : i === index ? "current" : undefined}
          aria-current={i === index ? "step" : undefined}
        >
          {STEP_LABEL[step]}
        </li>
      ))}
    </ol>
  );
}

function IssuedResultPanel({ result, onNew }: { result: IssuedResult; onNew: () => void }) {
  const { prepared, credentialId, holderName, txHash, blockNumber } = result;
  const { request, uploads, secret } = prepared;
  const txUrl = explorerTxUrl(txHash);
  const txCode = <code title={txHash}>{`${txHash.slice(0, 12)}…${txHash.slice(-8)}`}</code>;
  const [saved, setSaved] = useState(false);

  function close() {
    const message =
      "Bạn chưa tải hoặc sao chép gói bí mật. Đóng kết quả này thì không xem lại được gói bí mật nữa (trừ khi người nhận đã quét mã QR). Vẫn tiếp tục?";
    if (saved || window.confirm(message)) onNew();
  }

  return (
    <div className="issued-result">
      <p className="notice ok" role="status">
        <strong>Đã phát hành chứng chỉ {request.credentialNo}.</strong> Soulbound Token
        {credentialId !== null && ` #${credentialId}`} đã được mint vào ví người nhận.
      </p>
      <dl className="kv">
        <dt>Người nhận</dt>
        <dd>
          {holderName} · <AddressLink address={request.holder} />
        </dd>
        <dt>Văn bằng</dt>
        <dd>
          {request.title} · {CREDENTIAL_TYPE_LABEL[request.credentialType]}
        </dd>
        <dt>Hiệu lực</dt>
        <dd>{request.expiresAt > 0n ? `Đến hết ngày ${formatDate(request.expiresAt)}` : "Vô thời hạn"}</dd>
        <dt>File bằng (IPFS)</dt>
        <dd>
          <CidLink cid={uploads.document.cid} />
        </dd>
        {uploads.transcript && (
          <>
            <dt>Bảng điểm (đã mã hóa)</dt>
            <dd>
              <CidLink cid={uploads.transcript.cid} />
            </dd>
          </>
        )}
        <dt>Metadata (tokenURI)</dt>
        <dd>
          <CidLink cid={uploads.metadata.cid} />
        </dd>
        <dt>Giao dịch</dt>
        <dd>
          {txUrl ? (
            <a href={txUrl} target="_blank" rel="noreferrer">
              {txCode}
            </a>
          ) : (
            txCode
          )}{" "}
          · block {blockNumber}
        </dd>
      </dl>
      <SecretBundlePanel secret={secret} holderName={holderName} onSaved={() => setSaved(true)} />
      <div className="actions">
        <a
          className="btn btn-outline"
          href={verifierUrl(window.location.origin, request.credentialNo, request.holder)}
          target="_blank"
          rel="noreferrer"
        >
          Kiểm tra trong Verifier ↗
        </a>
        <button type="button" className="btn" onClick={close}>
          Phát hành chứng chỉ khác
        </button>
      </div>
    </div>
  );
}

function CidLink({ cid }: { cid: string }) {
  return (
    <a href={ipfsUrl(cid)} target="_blank" rel="noreferrer">
      <code title={cid}>{cid.length > 24 ? `${cid.slice(0, 12)}…${cid.slice(-8)}` : cid}</code>
    </a>
  );
}

// ─────────────────────────── Các ô nhập dùng chung ───────────────────────────

function FieldLabel({ htmlFor, label, optional }: { htmlFor: string; label: string; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor}>
      {label}
      {optional && <span className="muted"> (không bắt buộc)</span>}
    </label>
  );
}

function FieldMessage({ id, error, hint }: { id: string; error?: string; hint?: ReactNode }) {
  if (error) {
    return (
      <p className="field-error" id={id}>
        {error}
      </p>
    );
  }
  return hint ? (
    <p className="field-hint" id={id}>
      {hint}
    </p>
  ) : null;
}

interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: ReactNode;
  type?: "text" | "date";
  wide?: boolean;
  optional?: boolean;
  placeholder?: string;
  inputMode?: "numeric" | "decimal";
  min?: string;
  max?: string;
}

function TextField({ id, label, value, onChange, error, hint, type = "text", wide, optional, ...rest }: TextFieldProps) {
  const messageId = `${id}-msg`;
  return (
    <div className={wide ? "field wide" : "field"}>
      <FieldLabel htmlFor={id} label={label} optional={optional} />
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        {...rest}
      />
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  );
}

function FileField({
  id,
  label,
  accept,
  optional,
  error,
  hint,
  inputRef,
  onChange,
}: {
  id: string;
  label: string;
  accept: string;
  optional?: boolean;
  error?: string;
  hint: ReactNode;
  inputRef: RefObject<HTMLInputElement | null>;
  onChange: (file: File | null) => void;
}) {
  const messageId = `${id}-msg`;
  return (
    <div className="field">
      <FieldLabel htmlFor={id} label={label} optional={optional} />
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        aria-invalid={error ? true : undefined}
        aria-describedby={messageId}
      />
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  );
}

// ─────────────────────────── Chứng chỉ đã phát hành ───────────────────────────

interface IssuedRow {
  credential: Credential;
  status: CredentialStatus;
}

async function loadIssued(issuer: string): Promise<IssuedRow[]> {
  const registry = getRegistry();
  const ids: bigint[] = Array.from(await registry.getCredentialsByIssuer(issuer));
  const rows = await Promise.all(
    ids.map(async (id) => {
      const [raw, status] = await Promise.all([registry.getCredential(id), registry.getCredentialStatus(id)]);
      return { credential: parseCredential(raw), status: Number(status) as CredentialStatus };
    }),
  );
  return rows.reverse(); // mới phát hành lên đầu
}

function IssuedCredentials({
  issuer,
  canRevoke,
  reloadToken,
  onChanged,
}: {
  issuer: Issuer;
  canRevoke: boolean;
  reloadToken: number;
  onChanged: () => void;
}) {
  const wallet = useWallet();
  const tx = useTx();
  const [rows, setRows] = useState<Load<IssuedRow[]>>({ state: "loading" });
  const [refreshToken, setRefreshToken] = useState(0);
  const [revoking, setRevoking] = useState<{ id: bigint; reason: string; submitted: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadIssued(issuer.account)
      .then((data) => {
        if (!cancelled) setRows({ state: "ok", data });
      })
      .catch((err: unknown) => {
        if (!cancelled) setRows({ state: "error", message: contractErrorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [issuer.account, reloadToken, refreshToken]);

  const list = rows.state === "ok" ? rows.data : [];
  const count = (status: CredentialStatus) => list.filter((r) => r.status === status).length;
  const expired = count(CredentialStatus.Expired);

  async function revoke(e: FormEvent<HTMLFormElement>, credential: Credential) {
    e.preventDefault();
    if (!revoking) return;
    if (revocationReasonError(revoking.reason)) {
      setRevoking({ ...revoking, submitted: true });
      return;
    }
    const reason = revoking.reason.trim();
    const receipt = await tx.run(`Thu hồi chứng chỉ ${credential.credentialNo}`, () =>
      getRegistry(wallet.requireSigner()).revokeCredential(credential.id, reason),
    );
    if (receipt) {
      setRevoking(null);
      onChanged();
    }
  }

  return (
    <section className="card" aria-labelledby="issued-title">
      <div className="card-head">
        <h3 id="issued-title">Chứng chỉ đã phát hành</h3>
        {rows.state === "ok" && (
          <span className="muted small">
            {list.length} chứng chỉ · {count(CredentialStatus.Valid)} hợp lệ · {count(CredentialStatus.Revoked)} đã thu
            hồi{expired > 0 && ` · ${expired} hết hạn`}
          </span>
        )}
        <button type="button" className="btn-link" onClick={() => setRefreshToken((n) => n + 1)}>
          Tải lại
        </button>
      </div>
      {rows.state === "loading" && <p className="muted">Đang tải danh sách…</p>}
      {rows.state === "error" && (
        <p>
          <span className="badge error">Lỗi</span> {rows.message}
        </p>
      )}
      {rows.state === "ok" && list.length === 0 && <p className="muted">Đơn vị chưa phát hành chứng chỉ nào.</p>}
      {list.length > 0 && (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Số hiệu</th>
                <th scope="col">Văn bằng</th>
                <th scope="col">Người nhận</th>
                <th scope="col">Ngày cấp</th>
                <th scope="col">Trạng thái</th>
                {canRevoke && (
                  <th scope="col">
                    <span className="sr-only">Thao tác</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {list.map(({ credential: c, status }) => {
                const id = c.id.toString();
                const reasonError = revoking?.id === c.id ? revocationReasonError(revoking.reason) : null;
                return (
                  <tr key={id} className={status === CredentialStatus.Revoked ? "inactive" : undefined}>
                    <td>
                      <code>{c.credentialNo}</code>
                      <div className="muted small">SBT #{id}</div>
                    </td>
                    <td>
                      {c.title}
                      <div className="muted small">{CREDENTIAL_TYPE_LABEL[c.credentialType]}</div>
                    </td>
                    <td>
                      <AddressLink address={c.holder} />
                    </td>
                    <td className="nowrap">
                      {formatDate(c.issuedAt)}
                      {c.expiresAt > 0 && <div className="muted small">Hết hạn {formatDate(c.expiresAt)}</div>}
                    </td>
                    <td>
                      <StatusBadge status={status} />
                      {status === CredentialStatus.Revoked && (
                        <div className="muted small">
                          {formatDateTime(c.revokedAt)} · {c.revocationReason}
                        </div>
                      )}
                    </td>
                    {canRevoke && (
                      <td className="row-actions">
                        {status === CredentialStatus.Revoked ? null : revoking?.id === c.id ? (
                          <form className="confirm" onSubmit={(e) => void revoke(e, c)} noValidate>
                            <label htmlFor={`reason-${id}`}>Lý do thu hồi (công khai trên blockchain)</label>
                            <input
                              id={`reason-${id}`}
                              className="input"
                              placeholder="VD: Cấp nhầm thông tin"
                              maxLength={REASON_MAX_LENGTH}
                              autoComplete="off"
                              autoFocus
                              value={revoking.reason}
                              onChange={(e) => {
                                const reason = e.target.value;
                                setRevoking((r) => r && { ...r, reason });
                              }}
                              disabled={tx.busy}
                              aria-invalid={revoking.submitted && reasonError ? true : undefined}
                              aria-describedby={`reason-${id}-msg`}
                            />
                            {revoking.submitted && reasonError && (
                              <span className="field-error" id={`reason-${id}-msg`}>
                                {reasonError}
                              </span>
                            )}
                            <div className="actions tight">
                              <button type="submit" className="btn btn-sm btn-danger" disabled={tx.busy}>
                                {tx.busy ? "Đang thu hồi…" : "Xác nhận thu hồi"}
                              </button>
                              <button
                                type="button"
                                className="btn-link"
                                onClick={() => setRevoking(null)}
                                disabled={tx.busy}
                              >
                                Hủy
                              </button>
                            </div>
                          </form>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => {
                              tx.reset();
                              setRevoking({ id: c.id, reason: "", submitted: false });
                            }}
                            disabled={tx.busy}
                          >
                            Thu hồi
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <TxStatus state={tx.state} />
    </section>
  );
}

function StatusBadge({ status }: { status: CredentialStatus }) {
  const tone = status === CredentialStatus.Valid ? "ok" : status === CredentialStatus.Expired ? "warn" : "error";
  return <span className={`badge ${tone}`}>{CREDENTIAL_STATUS_LABEL[status]}</span>;
}
