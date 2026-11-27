import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router";

import DocumentIntegrityCheck from "../components/DocumentIntegrityCheck";
import PersonalDataCheck from "../components/PersonalDataCheck";
import QrScanner from "../components/QrScanner";
import SbtOwnershipCheck from "../components/SbtOwnershipCheck";
import TranscriptViewer from "../components/TranscriptViewer";
import { explorerAddressUrl } from "../config";
import { getRegistry } from "../lib/contracts";
import { contractErrorMessage } from "../lib/errors";
import { credentialNoError, formatDate, formatDateTime, normalizeCredentialNo, safeHttpUrl } from "../lib/format";
import { fetchJsonFromIpfs, ipfsUrl } from "../lib/ipfs";
import type { CredentialMetadata } from "../lib/metadata";
import type { ShareParams } from "../lib/share";
import {
  CREDENTIAL_TYPE_LABEL,
  ISSUER_TYPE_LABEL,
  parseIssuer,
  parseVerification,
  type Credential,
  type Issuer,
  type VerificationResult,
} from "../lib/types";
import {
  classifyScannedText,
  describeVerification,
  issuerWarning,
  linkContextFor,
  readShareParams,
  type LinkContext,
} from "../lib/verifier";

/**
 * Verifier Tool (Tiêu chí 2 + 3 + 4) · Phụ trách: Hương
 * Nhà tuyển dụng nhập / quét QR số hiệu chứng chỉ → Hợp lệ / Đã thu hồi / Hết hạn / Không tồn tại.
 * Chỉ dùng lời gọi view qua RPC chỉ-đọc (getRegistry() không truyền signer) → không cần ví, không tốn gas.
 *
 * Mở từ link chia sẻ (lib/share.ts): tự điền số hiệu + ví ứng viên; phần #s/#k (salt, khóa bảng điểm) chỉ
 * nằm trên trình duyệt, dùng để đối chiếu CCCD/GPA và giải mã bảng điểm. Đọc xong thì xóa #s/#k khỏi thanh
 * địa chỉ (docs/04 §10 mục 14) để salt/khóa không nằm lại trong lịch sử trình duyệt hay dấu trang.
 */

type Lookup =
  | { state: "idle" }
  | { state: "loading"; credentialNo: string }
  | { state: "done"; credentialNo: string; result: VerificationResult; checkedAt: number }
  | { state: "error"; credentialNo: string; message: string };

type Load<T> = { state: "loading" } | { state: "ok"; data: T } | { state: "error"; message: string };

export default function VerifierPage() {
  const [link, setLink] = useState<ShareParams | null>(() => readShareParams(window.location.href));
  const [input, setInput] = useState(() => link?.credentialNo ?? "");
  const [inputError, setInputError] = useState<string | null>(null);
  const [lookup, setLookup] = useState<Lookup>(() =>
    link?.credentialNo ? { state: "loading", credentialNo: link.credentialNo } : { state: "idle" },
  );
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const requestRef = useRef(0);

  /** Gọi verifyCredential() — chỉ setState sau khi có kết quả; bỏ kết quả của lượt tra cứu cũ. */
  const runLookup = useCallback(async (credentialNo: string) => {
    const request = ++requestRef.current;
    try {
      const raw = await getRegistry().verifyCredential(credentialNo);
      if (request !== requestRef.current) return;
      setLookup({ state: "done", credentialNo, result: parseVerification(raw), checkedAt: Date.now() });
    } catch (err) {
      if (request !== requestRef.current) return;
      setLookup({ state: "error", credentialNo, message: contractErrorMessage(err) });
    }
  }, []);

  const verify = useCallback(
    (credentialNo: string) => {
      setLookup({ state: "loading", credentialNo });
      void runLookup(credentialNo);
    },
    [runLookup],
  );

  // Mở từ link / QR chia sẻ → xác thực ngay
  const initialNo = useRef(link?.credentialNo ?? null);
  useEffect(() => {
    if (initialNo.current) void runLookup(initialNo.current);
  }, [runLookup]);

  // Salt/khóa đã nằm trong state → bỏ fragment khỏi URL (giữ ?no=&holder= để tải lại trang vẫn xác thực được)
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (location.hash) void navigate({ pathname: location.pathname, search: location.search }, { replace: true });
  }, [location.hash, location.pathname, location.search, navigate]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const credentialNo = normalizeCredentialNo(input);
    const error = credentialNoError(credentialNo);
    setInputError(error);
    setScanError(null);
    if (error) return;
    setInput(credentialNo);
    verify(credentialNo);
  }

  function onScan(text: string) {
    setScanning(false);
    const target = classifyScannedText(text);
    if (target.kind === "invalid") {
      setScanError(target.message);
      return;
    }
    setScanError(null);
    setInputError(null);
    if (target.kind === "link") setLink(target.params);
    const credentialNo = target.kind === "link" ? target.params.credentialNo : target.credentialNo;
    setInput(credentialNo);
    verify(credentialNo);
  }

  const busy = lookup.state === "loading";

  return (
    <>
      <h1>Verifier Tool</h1>
      <p className="lead">
        Nhập số hiệu chứng chỉ ứng viên cung cấp (hoặc quét QR) để xác thực tức thì trên blockchain — không cần liên hệ
        trường/công ty cũ, không cần ví MetaMask, không mất phí.
      </p>

      <section className="card verifier-search">
        <form onSubmit={onSubmit} noValidate>
          <label htmlFor="credential-no" className="field-label">
            Số hiệu bằng / chứng chỉ
          </label>
          <div className="input-row">
            <input
              id="credential-no"
              type="text"
              className="input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="VD: UIT-2026-HTTT-000001"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              enterKeyHint="search"
              aria-invalid={inputError ? true : undefined}
              aria-describedby={inputError ? "credential-no-error" : undefined}
            />
            <button type="submit" className="btn" disabled={busy}>
              {busy ? "Đang xác thực…" : "Xác thực"}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setScanError(null);
                setScanning((s) => !s);
              }}
              aria-expanded={scanning}
            >
              {scanning ? "Đóng quét QR" : "Quét QR"}
            </button>
          </div>
          {inputError && (
            <p id="credential-no-error" className="field-error">
              {inputError}
            </p>
          )}
        </form>
        {scanning && <QrScanner onResult={onScan} onCancel={() => setScanning(false)} />}
        {scanError && <p className="notice warn">{scanError}</p>}
      </section>

      <div aria-live="polite">
        {lookup.state === "loading" && (
          <section className="card verdict loading">
            <p className="verdict-title">Đang tra cứu…</p>
            <p>
              Đọc chứng chỉ <code>{lookup.credentialNo}</code> trực tiếp từ hợp đồng trên blockchain.
            </p>
          </section>
        )}

        {lookup.state === "error" && (
          <section className="notice error">
            <p>
              <strong>Không tra cứu được chứng chỉ {lookup.credentialNo}.</strong> {lookup.message}
            </p>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => verify(lookup.credentialNo)}>
              Thử lại
            </button>
          </section>
        )}

        {lookup.state === "done" && (
          <VerificationReport
            key={`${lookup.credentialNo}:${lookup.checkedAt}`}
            credentialNo={lookup.credentialNo}
            result={lookup.result}
            checkedAt={lookup.checkedAt}
            context={linkContextFor(lookup.credentialNo, link)}
            onRecheck={() => verify(lookup.credentialNo)}
          />
        )}
      </div>
    </>
  );
}

function VerificationReport({
  credentialNo,
  result,
  checkedAt,
  context,
  onRecheck,
}: {
  credentialNo: string;
  result: VerificationResult;
  checkedAt: number;
  context: LinkContext;
  onRecheck: () => void;
}) {
  const verdict = describeVerification(result, credentialNo);
  const credential = result.credential;

  return (
    <>
      <section className={`card verdict ${verdict.tone}`}>
        <p className="verdict-label">Kết quả xác thực</p>
        <p className="verdict-title">
          <VerdictIcon valid={result.isValid} />
          {verdict.title}
        </p>
        {credential && (
          <p className="verdict-subject">
            {credential.title} · <code>{credential.credentialNo}</code>
          </p>
        )}
        {verdict.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <p className="small verdict-meta">
          Tra cứu lúc {formatDateTime(Math.floor(checkedAt / 1000))} ·{" "}
          <button type="button" className="btn-link" onClick={onRecheck}>
            Kiểm tra lại
          </button>
        </p>
      </section>

      {credential && (
        <>
          <CredentialDetails credential={credential} transcriptKey={context.transcriptKey} />
          <IssuerCard address={credential.issuer} />
          <SbtOwnershipCheck tokenId={credential.id} expectedHolder={context.holder ?? credential.holder} />
          <DocumentIntegrityCheck documentCID={credential.documentCID} documentHash={credential.documentHash} />
          <PersonalDataCheck
            salt={context.salt}
            citizenIdHash={credential.citizenIdHash}
            gpaHash={credential.gpaHash}
          />
        </>
      )}
    </>
  );
}

/** Icon cạnh chữ kết quả: ✓ hợp lệ, ✗ không hợp lệ (thu hồi / hết hạn / không tồn tại). Màu theo khối kết quả. */
function VerdictIcon({ valid }: { valid: boolean }) {
  return (
    <svg className="verdict-icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="currentColor" />
      <path
        d={valid ? "M6.5 12.5l3.5 3.5 7.5-8" : "M8 8l8 8M16 8l-8 8"}
        fill="none"
        stroke="var(--surface)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Thông tin chứng chỉ on-chain + metadata trên IPFS (họ tên, ngành…) + xem bảng điểm nếu link có khóa. */
function CredentialDetails({ credential, transcriptKey }: { credential: Credential; transcriptKey: string | null }) {
  const [metadata, setMetadata] = useState<Load<CredentialMetadata>>({ state: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetchJsonFromIpfs<CredentialMetadata>(credential.metadataCID)
      .then((data) => {
        if (!cancelled) setMetadata({ state: "ok", data });
      })
      .catch((err: unknown) => {
        if (!cancelled) setMetadata({ state: "error", message: (err as Error).message });
      });
    return () => {
      cancelled = true;
    };
  }, [credential.metadataCID]);

  const meta = metadata.state === "ok" ? metadata.data.credential : undefined;
  const metaMismatch = meta?.credentialNo && normalizeCredentialNo(meta.credentialNo) !== credential.credentialNo;
  const holderUrl = explorerAddressUrl(credential.holder);

  return (
    <>
      <section className="card">
        <h3>Thông tin chứng chỉ</h3>
        <dl className="kv">
          <dt>Tên văn bằng</dt>
          <dd>{credential.title}</dd>
          <dt>Loại</dt>
          <dd>{CREDENTIAL_TYPE_LABEL[credential.credentialType]}</dd>
          <dt>Số hiệu</dt>
          <dd>
            <code>{credential.credentialNo}</code>
          </dd>
          {meta?.holder?.name && (
            <>
              <dt>Người nhận</dt>
              <dd>{meta.holder.name}</dd>
            </>
          )}
          {meta?.program && (
            <>
              <dt>Ngành học</dt>
              <dd>
                {meta.program.major}
                {meta.program.degreeLevel ? ` · ${meta.program.degreeLevel}` : ""} · tốt nghiệp năm{" "}
                {meta.program.graduationYear}
              </dd>
            </>
          )}
          {meta?.employment && (
            <>
              <dt>Vị trí</dt>
              <dd>
                {meta.employment.position}
                {meta.employment.department ? ` · ${meta.employment.department}` : ""} ({meta.employment.startDate} →{" "}
                {meta.employment.endDate || "nay"})
              </dd>
            </>
          )}
          <dt>Ngày cấp</dt>
          <dd>{formatDate(credential.issuedAt)}</dd>
          <dt>Hết hạn</dt>
          <dd>{credential.expiresAt > 0 ? formatDate(credential.expiresAt) : "Vô thời hạn"}</dd>
          {credential.revoked && (
            <>
              <dt>Thu hồi lúc</dt>
              <dd>{formatDateTime(credential.revokedAt)}</dd>
              <dt>Lý do thu hồi</dt>
              <dd>{credential.revocationReason || "—"}</dd>
            </>
          )}
          <dt>Ví người nhận</dt>
          <dd>
            {holderUrl ? (
              <a href={holderUrl} target="_blank" rel="noreferrer">
                <code>{credential.holder}</code>
              </a>
            ) : (
              <code>{credential.holder}</code>
            )}
          </dd>
          <dt>Mã chứng chỉ / Token ID</dt>
          <dd>
            <code>#{credential.id.toString()}</code>
          </dd>
          <dt>Metadata (IPFS)</dt>
          <dd>
            <a href={ipfsUrl(credential.metadataCID)} target="_blank" rel="noreferrer">
              <code>{credential.metadataCID}</code>
            </a>
          </dd>
        </dl>
        {metadata.state === "loading" && <p className="small muted">Đang tải metadata từ IPFS…</p>}
        {metadata.state === "error" && (
          <p className="notice warn">
            Không tải được metadata từ IPFS ({metadata.message}). Kết quả xác thực ở trên vẫn đúng vì đọc trực tiếp từ
            blockchain.
          </p>
        )}
        {metaMismatch && (
          <p className="notice warn">
            Metadata trên IPFS ghi số hiệu “{meta?.credentialNo}”, không khớp số hiệu on-chain — hãy liên hệ đơn vị cấp.
          </p>
        )}
      </section>

      {credential.transcriptCID && meta?.transcript && (
        <TranscriptViewer
          transcriptCID={credential.transcriptCID}
          iv={meta.transcript.iv}
          mimeType={meta.transcript.mimeType}
          transcriptKey={transcriptKey}
        />
      )}
    </>
  );
}

/** Đơn vị cấp: getIssuer() + isTrustedIssuer() — cảnh báo nếu đã bị gỡ quyền. */
function IssuerCard({ address }: { address: string }) {
  const [issuer, setIssuer] = useState<Load<{ issuer: Issuer; trusted: boolean }>>({ state: "loading" });

  useEffect(() => {
    let cancelled = false;
    const registry = getRegistry();
    Promise.all([registry.getIssuer(address), registry.isTrustedIssuer(address)])
      .then(([raw, trusted]) => {
        if (!cancelled) setIssuer({ state: "ok", data: { issuer: parseIssuer(address, raw), trusted: Boolean(trusted) } });
      })
      .catch((err: unknown) => {
        if (!cancelled) setIssuer({ state: "error", message: contractErrorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [address]);

  const addressUrl = explorerAddressUrl(address);

  return (
    <section className="card">
      <h3>Đơn vị cấp</h3>
      {issuer.state === "loading" && <p className="small muted">Đang đọc thông tin đơn vị cấp…</p>}
      {issuer.state === "error" && <p className="notice warn">Không đọc được thông tin đơn vị cấp: {issuer.message}</p>}
      {issuer.state === "ok" && (
        <IssuerDetails issuer={issuer.data.issuer} trusted={issuer.data.trusted} addressUrl={addressUrl} />
      )}
    </section>
  );
}

function IssuerDetails({ issuer, trusted, addressUrl }: { issuer: Issuer; trusted: boolean; addressUrl: string | null }) {
  const warning = issuerWarning(issuer, trusted);
  const website = safeHttpUrl(issuer.website);

  return (
    <>
      <dl className="kv">
        <dt>Tên đơn vị</dt>
        <dd>
          <strong>{issuer.name || "—"}</strong>{" "}
          {trusted ? <span className="badge ok">Đang được định danh</span> : <span className="badge warn">Đã bị gỡ quyền</span>}
        </dd>
        <dt>Loại</dt>
        <dd>{issuer.registeredAt ? ISSUER_TYPE_LABEL[issuer.issuerType] : "—"}</dd>
        <dt>Website</dt>
        <dd>
          {website ? (
            <a href={website.href} target="_blank" rel="noreferrer">
              {website.host}
            </a>
          ) : (
            "—"
          )}
        </dd>
        <dt>Ngày định danh</dt>
        <dd>{formatDate(issuer.registeredAt)}</dd>
        <dt>Ví đơn vị</dt>
        <dd>
          {addressUrl ? (
            <a href={addressUrl} target="_blank" rel="noreferrer">
              <code>{issuer.account}</code>
            </a>
          ) : (
            <code>{issuer.account}</code>
          )}
        </dd>
      </dl>
      {warning && <p className="notice warn">{warning}</p>}
      <p className="small muted">
        Đối chiếu tên và website với đơn vị thật — chỉ quản trị hệ thống mới định danh được ví phát hành.
      </p>
    </>
  );
}
