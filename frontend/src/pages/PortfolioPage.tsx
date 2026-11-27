import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";

import AddressLink from "../components/AddressLink";
import ImportSbtGuide from "../components/ImportSbtGuide";
import QrScanner from "../components/QrScanner";
import TranscriptViewer from "../components/TranscriptViewer";
import { CHAIN, CHAIN_ID } from "../config";
import { getRegistry } from "../lib/contracts";
import { contractErrorMessage } from "../lib/errors";
import { formatDate, formatDateTime, normalizeCredentialNo, safeHttpUrl } from "../lib/format";
import { fetchJsonFromIpfs, ipfsUrl } from "../lib/ipfs";
import type { CredentialMetadata } from "../lib/metadata";
import {
  SECRET_FILE_MAX_BYTES,
  browserStorage,
  describeSummary,
  findCredentialForBundle,
  loadSecretBundles,
  maskSecret,
  parseSecretBundle,
  shareWarning,
  storeSecretBundles,
  summarizePortfolio,
  type SecretBundleMap,
} from "../lib/portfolio";
import { buildShareLink, type SecretBundle } from "../lib/share";
import {
  CREDENTIAL_STATUS_LABEL,
  CREDENTIAL_TYPE_LABEL,
  CredentialStatus,
  ISSUER_TYPE_LABEL,
  parseCredential,
  parseIssuer,
  type Credential,
  type Issuer,
} from "../lib/types";
import { METAMASK_DOWNLOAD_URL, shortenAddress, useWallet } from "../lib/wallet";

/**
 * User Portfolio (Tiêu chí 2 · LH-5): người học xem các bằng cấp mình đang sở hữu và chia sẻ cho nhà tuyển dụng.
 *  - Kết nối ví → getCredentialsByHolder(address) → getCredential(id) + getCredentialStatus(id) + getIssuer(issuer).
 *    Mọi lời gọi là view qua RPC chỉ-đọc: trang không gửi giao dịch, không tốn gas.
 *  - “Gói bí mật” (salt + khóa bảng điểm) do Issuer Portal tạo: dán JSON / chọn file / quét QR → lưu localStorage
 *    theo số hiệu (lib/portfolio.ts). Không gửi lên server, không lên blockchain.
 *  - Link + QR chia sẻ (lib/share.ts): ?no=&holder= công khai, #s=&k= bí mật (tùy chọn kèm hoặc không).
 *  - Gắn sẵn component của nhóm: <TranscriptViewer> (Bảo) xem bảng điểm, <ImportSbtGuide> (Vũ) thêm NFT vào MetaMask.
 */

type Load<T> = { state: "loading" } | { state: "ok"; data: T } | { state: "error"; message: string };

interface IssuerInfo {
  issuer: Issuer;
  /** isTrustedIssuer(): đơn vị còn được định danh hay đã bị gỡ quyền */
  trusted: boolean;
}

interface PortfolioItem {
  credential: Credential;
  status: CredentialStatus;
  issuer: IssuerInfo;
}

/** Chứng chỉ của ví `holder`, mới phát hành lên đầu, kèm thông tin đơn vị cấp. */
async function loadPortfolio(holder: string): Promise<PortfolioItem[]> {
  const registry = getRegistry();
  const ids: bigint[] = Array.from(await registry.getCredentialsByHolder(holder));
  const rows = await Promise.all(
    ids.map(async (id) => {
      const [raw, status] = await Promise.all([registry.getCredential(id), registry.getCredentialStatus(id)]);
      return { credential: parseCredential(raw), status: Number(status) as CredentialStatus };
    }),
  );

  const issuerAddresses = [...new Set(rows.map((r) => r.credential.issuer))];
  const issuers = new Map<string, IssuerInfo>(
    await Promise.all(
      issuerAddresses.map(async (address) => {
        const [raw, trusted] = await Promise.all([registry.getIssuer(address), registry.isTrustedIssuer(address)]);
        return [address, { issuer: parseIssuer(address, raw), trusted: Boolean(trusted) }] as const;
      }),
    ),
  );

  return rows.reverse().map((row) => ({ ...row, issuer: issuers.get(row.credential.issuer)! }));
}

/** Gói bí mật lưu trên trình duyệt (localStorage, tách theo mạng). */
function useSecretBundles() {
  const [bundles, setBundles] = useState<SecretBundleMap>(() => loadSecretBundles(browserStorage(), CHAIN_ID));
  const [persisted, setPersisted] = useState(true);

  function update(next: SecretBundleMap) {
    setBundles(next);
    setPersisted(storeSecretBundles(browserStorage(), CHAIN_ID, next));
  }

  return {
    bundles,
    /** false = trình duyệt chặn lưu (ẩn danh…) → gói chỉ dùng được đến khi đóng trang */
    persisted,
    save: (bundle: SecretBundle) => update({ ...bundles, [bundle.credentialNo]: bundle }),
    remove: (credentialNo: string) => {
      const next = { ...bundles };
      delete next[credentialNo];
      update(next);
    },
  };
}

/** Sao chép vào clipboard + trạng thái hiển thị ngắn. */
function useCopy(): [copied: "ok" | "error" | null, copy: (text: string) => void] {
  const [copied, setCopied] = useState<"ok" | "error" | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = useCallback((text: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => setCopied("ok"))
      .catch(() => setCopied("error"))
      .finally(() => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(null), 2500);
      });
  }, []);

  return [copied, copy];
}

export default function PortfolioPage() {
  const wallet = useWallet();
  const [portfolio, setPortfolio] = useState<{ address: string; load: Load<PortfolioItem[]> } | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [selectedNo, setSelectedNo] = useState<string | null>(null);
  const [lastImported, setLastImported] = useState<string | null>(null);
  const secrets = useSecretBundles();
  const detailRef = useRef<HTMLDivElement>(null);

  // Đọc chứng chỉ của ví đang kết nối qua RPC chỉ-đọc (đổi tài khoản trong MetaMask → đọc lại)
  useEffect(() => {
    const address = wallet.address;
    if (!address) return;
    let cancelled = false;
    loadPortfolio(address)
      .then((data) => {
        if (!cancelled) setPortfolio({ address, load: { state: "ok", data } });
      })
      .catch((err: unknown) => {
        if (!cancelled) setPortfolio({ address, load: { state: "error", message: contractErrorMessage(err) } });
      });
    return () => {
      cancelled = true;
    };
  }, [wallet.address, reloadToken]);

  const load = wallet.address && portfolio?.address === wallet.address ? portfolio.load : null;
  const items = load?.state === "ok" ? load.data : [];
  const selected = items.find((i) => i.credential.credentialNo === selectedNo) ?? items[0] ?? null;

  function reload() {
    if (wallet.address) setPortfolio({ address: wallet.address, load: { state: "loading" } });
    setReloadToken((n) => n + 1);
  }

  function select(credentialNo: string) {
    setSelectedNo(credentialNo);
    requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  /** Lưu gói bí mật nếu thuộc một chứng chỉ trong ví; trả về lỗi (null = đã lưu). */
  function importBundle(bundle: SecretBundle): string | null {
    const owner = findCredentialForBundle(
      bundle,
      items.map((i) => i.credential),
    );
    if (!owner) {
      return (
        `Gói bí mật này của chứng chỉ ${bundle.credentialNo}, không có trong ví đang kết nối. ` +
        "Kiểm tra lại tài khoản MetaMask hoặc hỏi lại đơn vị cấp."
      );
    }
    secrets.save(bundle);
    setLastImported(bundle.credentialNo);
    setSelectedNo(owner.credentialNo);
    return null;
  }

  return (
    <>
      <h1>User Portfolio</h1>
      <p className="lead">
        Kho chứng chỉ cá nhân: mọi bằng cấp gắn với ví của bạn dưới dạng Soulbound Token — không ai chuyển đi hay làm giả
        được. Chọn một chứng chỉ để nhập gói bí mật và tạo link / mã QR chia sẻ cho nhà tuyển dụng.
      </p>

      <PortfolioAccess load={load} onRetry={reload} />

      {items.length > 0 && (
        <section className="card" aria-labelledby="portfolio-list-title">
          <div className="card-head">
            <h3 id="portfolio-list-title">Chứng chỉ của bạn</h3>
            <span className="muted small">{describeSummary(summarizePortfolio(items))}</span>
            <button type="button" className="btn-link" onClick={reload}>
              Tải lại
            </button>
          </div>
          <ul className="credential-list">
            {items.map((item) => (
              <CredentialTile
                key={item.credential.id.toString()}
                item={item}
                selected={item === selected}
                hasSecret={Boolean(secrets.bundles[normalizeCredentialNo(item.credential.credentialNo)])}
                onSelect={() => select(item.credential.credentialNo)}
              />
            ))}
          </ul>
        </section>
      )}

      {selected && (
        <div ref={detailRef} className="portfolio-detail">
          <CredentialDetail
            key={selected.credential.id.toString()}
            item={selected}
            secret={secrets.bundles[normalizeCredentialNo(selected.credential.credentialNo)] ?? null}
            persisted={secrets.persisted}
            justImported={lastImported === normalizeCredentialNo(selected.credential.credentialNo)}
            onImport={importBundle}
            onRemoveSecret={() => {
              setLastImported(null);
              secrets.remove(normalizeCredentialNo(selected.credential.credentialNo));
            }}
          />
        </div>
      )}
    </>
  );
}

// ─────────────────────────────── Ví & danh sách ───────────────────────────────

function PortfolioAccess({ load, onRetry }: { load: Load<PortfolioItem[]> | null; onRetry: () => void }) {
  const wallet = useWallet();

  if (!wallet.hasProvider) {
    return (
      <div className="notice">
        <p>Cần tiện ích MetaMask để mở kho chứng chỉ gắn với ví của bạn.</p>
        <a className="btn btn-sm" href={METAMASK_DOWNLOAD_URL} target="_blank" rel="noreferrer">
          Cài MetaMask
        </a>
      </div>
    );
  }

  if (!wallet.address) {
    return (
      <div className="notice">
        <p>
          Kết nối ví MetaMask đã nhận bằng để xem các chứng chỉ của bạn. Trang chỉ đọc dữ liệu trên blockchain: không gửi
          giao dịch, không tốn phí gas.
        </p>
        <button type="button" className="btn" onClick={() => void wallet.connect()} disabled={wallet.connecting}>
          {wallet.connecting ? "Đang kết nối…" : "Kết nối ví MetaMask"}
        </button>
      </div>
    );
  }

  const short = <code>{shortenAddress(wallet.address)}</code>;
  if (!load || load.state === "loading") {
    return <p className="notice">Đang đọc chứng chỉ của ví {short} từ blockchain…</p>;
  }
  if (load.state === "error") {
    return (
      <div className="notice warn">
        <p>
          Không đọc được chứng chỉ của ví {short}: {load.message}
        </p>
        <button type="button" className="btn-link" onClick={onRetry}>
          Thử lại
        </button>
      </div>
    );
  }
  if (load.data.length === 0) return <EmptyPortfolio address={wallet.address} onRetry={onRetry} />;

  return (
    <p className="notice ok">
      Đã kết nối ví <AddressLink address={wallet.address} /> — chứng chỉ được đọc trực tiếp từ hợp đồng trên{" "}
      {CHAIN.name}, không cần gửi giao dịch.
    </p>
  );
}

function EmptyPortfolio({ address, onRetry }: { address: string; onRetry: () => void }) {
  const [copied, copy] = useCopy();
  return (
    <section className="card" aria-labelledby="empty-portfolio-title">
      <h3 id="empty-portfolio-title">Ví này chưa có chứng chỉ nào</h3>
      <p>
        Chưa có chứng chỉ nào được phát hành cho ví này trên {CHAIN.name}. Gửi địa chỉ ví bên dưới cho trường học / doanh
        nghiệp để được cấp — chứng chỉ sẽ hiện ở đây ngay sau khi đơn vị ký phát hành.
      </p>
      <div className="inline-copy">
        <code>{address}</code>
        <button type="button" className="btn secondary" onClick={() => copy(address)}>
          {copied === "ok" ? "Đã chép" : "Sao chép địa chỉ"}
        </button>
        <button type="button" className="btn-link" onClick={onRetry}>
          Tải lại
        </button>
      </div>
      {copied === "error" && <p className="small muted">Trình duyệt không cho sao chép — hãy chọn và chép địa chỉ thủ công.</p>}
    </section>
  );
}

function CredentialTile({
  item,
  selected,
  hasSecret,
  onSelect,
}: {
  item: PortfolioItem;
  selected: boolean;
  hasSecret: boolean;
  onSelect: () => void;
}) {
  const { credential: c, status, issuer } = item;
  return (
    <li>
      <button
        type="button"
        className={selected ? "credential-tile selected" : "credential-tile"}
        aria-pressed={selected}
        onClick={onSelect}
      >
        <span className="credential-tile-badges">
          <StatusBadge status={status} />
          {hasSecret && <span className="badge ok">Đã có gói bí mật</span>}
        </span>
        <strong>{c.title}</strong>
        <span className="small muted">
          {CREDENTIAL_TYPE_LABEL[c.credentialType]} · {issuer.issuer.name || shortenAddress(c.issuer)}
        </span>
        <span className="small">
          <code>{c.credentialNo}</code> · cấp ngày {formatDate(c.issuedAt)}
        </span>
      </button>
    </li>
  );
}

function StatusBadge({ status }: { status: CredentialStatus }) {
  const tone = status === CredentialStatus.Valid ? "ok" : status === CredentialStatus.Expired ? "warn" : "error";
  return <span className={`badge ${tone}`}>{CREDENTIAL_STATUS_LABEL[status]}</span>;
}

// ─────────────────────────────── Chi tiết chứng chỉ ───────────────────────────────

function CredentialDetail({
  item,
  secret,
  persisted,
  justImported,
  onImport,
  onRemoveSecret,
}: {
  item: PortfolioItem;
  secret: SecretBundle | null;
  persisted: boolean;
  justImported: boolean;
  onImport: (bundle: SecretBundle) => string | null;
  onRemoveSecret: () => void;
}) {
  const { credential } = item;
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

  const transcript = metadata.state === "ok" ? metadata.data.credential.transcript : undefined;

  return (
    <>
      <CredentialInfo item={item} metadata={metadata} />
      <SecretBundleCard
        credential={credential}
        secret={secret}
        persisted={persisted}
        justImported={justImported}
        onImport={onImport}
        onRemove={onRemoveSecret}
      />
      <ShareCard credential={credential} status={item.status} secret={secret} />
      {credential.transcriptCID && transcript && (
        <TranscriptViewer
          transcriptCID={credential.transcriptCID}
          iv={transcript.iv}
          mimeType={transcript.mimeType}
          transcriptKey={secret?.transcriptKey ?? null}
        />
      )}
      <ImportSbtGuide tokenId={credential.id} />
    </>
  );
}

function CredentialInfo({ item, metadata }: { item: PortfolioItem; metadata: Load<CredentialMetadata> }) {
  const { credential: c, status, issuer } = item;
  const meta = metadata.state === "ok" ? metadata.data.credential : undefined;
  const website = safeHttpUrl(issuer.issuer.website);

  return (
    <section className="card" aria-labelledby="credential-info-title">
      <div className="card-head">
        <h3 id="credential-info-title">{c.title}</h3>
        <StatusBadge status={status} />
      </div>
      {status === CredentialStatus.Revoked && (
        <p className="notice error">
          Chứng chỉ đã bị đơn vị cấp thu hồi lúc {formatDateTime(c.revokedAt)}. Lý do: {c.revocationReason || "(không ghi lý do)"}.
        </p>
      )}
      {status === CredentialStatus.Expired && (
        <p className="notice warn">Chứng chỉ đã hết hiệu lực từ {formatDate(c.expiresAt)}.</p>
      )}
      <dl className="kv">
        <dt>Số hiệu</dt>
        <dd>
          <code>{c.credentialNo}</code>
        </dd>
        <dt>Loại</dt>
        <dd>{CREDENTIAL_TYPE_LABEL[c.credentialType]}</dd>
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
        <dt>Đơn vị cấp</dt>
        <dd>
          <strong>{issuer.issuer.name || "—"}</strong>
          {issuer.issuer.registeredAt > 0 && ` · ${ISSUER_TYPE_LABEL[issuer.issuer.issuerType]}`}
          {website && (
            <>
              {" · "}
              <a href={website.href} target="_blank" rel="noreferrer">
                {website.host}
              </a>
            </>
          )}{" "}
          {!issuer.trusted && <span className="badge warn">Đã bị gỡ quyền phát hành</span>}
        </dd>
        <dt>Ngày cấp</dt>
        <dd>{formatDate(c.issuedAt)}</dd>
        <dt>Hết hạn</dt>
        <dd>{c.expiresAt > 0 ? formatDate(c.expiresAt) : "Vô thời hạn"}</dd>
        <dt>Soulbound Token</dt>
        <dd>
          <code>#{c.id.toString()}</code> · gắn cố định với ví của bạn, không chuyển nhượng được
        </dd>
        <dt>File bằng gốc (IPFS)</dt>
        <dd>
          <a href={ipfsUrl(c.documentCID)} target="_blank" rel="noreferrer">
            Mở file bằng ↗
          </a>
        </dd>
        <dt>Metadata (IPFS)</dt>
        <dd>
          <a href={ipfsUrl(c.metadataCID)} target="_blank" rel="noreferrer">
            <code>{c.metadataCID}</code>
          </a>
        </dd>
      </dl>
      {metadata.state === "loading" && <p className="small muted">Đang tải metadata từ IPFS…</p>}
      {metadata.state === "error" && (
        <p className="notice warn">
          Không tải được metadata từ IPFS ({metadata.message}). Thông tin chứng chỉ ở trên vẫn đúng vì đọc trực tiếp từ
          blockchain.
        </p>
      )}
    </section>
  );
}

// ─────────────────────────────── Gói bí mật ───────────────────────────────

function SecretBundleCard({
  credential,
  secret,
  persisted,
  justImported,
  onImport,
  onRemove,
}: {
  credential: Credential;
  secret: SecretBundle | null;
  persisted: boolean;
  justImported: boolean;
  onImport: (bundle: SecretBundle) => string | null;
  onRemove: () => void;
}) {
  const [replacing, setReplacing] = useState(false);
  const showImport = !secret || replacing;

  return (
    <section className="card" aria-labelledby="secret-title">
      <h3 id="secret-title">Gói bí mật</h3>
      <p className="small muted">
        Salt (để nhà tuyển dụng đối chiếu CCCD/GPA) và khóa giải mã bảng điểm mà đơn vị cấp giao cho bạn bằng mã QR hoặc
        file JSON. Gói chỉ lưu trên trình duyệt này, không gửi lên máy chủ hay blockchain — dùng máy chung thì bấm “Xóa
        khỏi trình duyệt này” sau khi dùng.
      </p>

      {secret && !replacing && (
        <>
          <p className="notice ok" role="status">
            {justImported ? "Đã lưu gói bí mật" : "Đã có gói bí mật"} của chứng chỉ <code>{secret.credentialNo}</code> trên
            trình duyệt này.
          </p>
          <dl className="kv small">
            <dt>Salt (CCCD/GPA)</dt>
            <dd>
              <code>{maskSecret(secret.salt)}</code>
            </dd>
            <dt>Khóa bảng điểm</dt>
            <dd>{secret.transcriptKey ? "Có" : <span className="muted">Không kèm bảng điểm</span>}</dd>
          </dl>
          {!persisted && (
            <p className="notice warn">
              Trình duyệt không cho lưu dữ liệu (chế độ ẩn danh?) — gói bí mật chỉ dùng được đến khi đóng trang này.
            </p>
          )}
          <div className="actions">
            <button type="button" className="btn-link" onClick={() => setReplacing(true)}>
              Nhập gói khác
            </button>
            <button
              type="button"
              className="btn-link"
              onClick={() => {
                if (window.confirm("Xóa gói bí mật của chứng chỉ này khỏi trình duyệt? Hãy chắc là bạn còn giữ file JSON / mã QR gốc.")) {
                  onRemove();
                }
              }}
            >
              Xóa khỏi trình duyệt này
            </button>
          </div>
        </>
      )}

      {showImport && (
        <SecretImport
          expectedNo={credential.credentialNo}
          onImport={(bundle) => {
            const error = onImport(bundle);
            if (!error) setReplacing(false);
            return error;
          }}
          onCancel={secret ? () => setReplacing(false) : undefined}
        />
      )}
    </section>
  );
}

function SecretImport({
  expectedNo,
  onImport,
  onCancel,
}: {
  expectedNo: string;
  onImport: (bundle: SecretBundle) => string | null;
  onCancel?: () => void;
}) {
  const [text, setText] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function importText(raw: string) {
    try {
      const failure = onImport(parseSecretBundle(raw));
      setError(failure);
      if (!failure) setText("");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    importText(text);
  }

  async function onPickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > SECRET_FILE_MAX_BYTES) {
      setError("File quá lớn — gói bí mật chỉ là file JSON vài trăm byte do Issuer Portal tạo.");
      return;
    }
    try {
      importText(await file.text());
    } catch {
      setError("Không đọc được file đã chọn.");
    }
  }

  return (
    <div className="secret-import">
      <form onSubmit={onSubmit} noValidate autoComplete="off">
        <div className="field">
          <label htmlFor="secret-json">Dán nội dung gói bí mật (JSON)</label>
          <textarea
            id="secret-json"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`{"version":1,"credentialNo":"${expectedNo}","salt":"0x…","transcriptKey":"…"}`}
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "secret-json-error" : undefined}
          />
        </div>
        <div className="actions">
          <button type="submit" className="btn" disabled={!text.trim()}>
            Lưu gói bí mật
          </button>
          <label className="btn btn-outline">
            Chọn file JSON
            <input type="file" accept="application/json,.json" hidden onChange={(e) => void onPickFile(e)} />
          </label>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setError(null);
              setScanning((s) => !s);
            }}
            aria-expanded={scanning}
          >
            {scanning ? "Đóng quét QR" : "Quét mã QR"}
          </button>
          {onCancel && (
            <button type="button" className="btn-link" onClick={onCancel}>
              Hủy
            </button>
          )}
        </div>
      </form>
      {scanning && (
        <QrScanner
          hint="Đưa mã QR gói bí mật (đơn vị cấp đưa cho bạn) vào giữa khung hình."
          onResult={(scanned) => {
            setScanning(false);
            importText(scanned);
          }}
          onCancel={() => setScanning(false)}
        />
      )}
      {error && (
        <p id="secret-json-error" className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// ─────────────────────────────── Chia sẻ ───────────────────────────────

function ShareCard({
  credential,
  status,
  secret,
}: {
  credential: Credential;
  status: CredentialStatus;
  secret: SecretBundle | null;
}) {
  const [includeSalt, setIncludeSalt] = useState(true);
  const [includeKey, setIncludeKey] = useState(true);
  const [copied, copy] = useCopy();

  const withSalt = Boolean(secret) && includeSalt;
  const withKey = Boolean(secret?.transcriptKey) && includeKey;
  /** gpaHash = 0x00…00 khi đơn vị cấp không đưa GPA lên chain */
  const hasGpa = !/^0x0+$/.test(credential.gpaHash);
  const link = buildShareLink(window.location.origin, credential.credentialNo, credential.holder, {
    salt: withSalt ? secret?.salt : null,
    transcriptKey: withKey ? secret?.transcriptKey : null,
  });
  const warning = shareWarning(status);
  const parts = ["số hiệu", "ví của bạn", ...(withSalt ? ["salt"] : []), ...(withKey ? ["khóa bảng điểm"] : [])];

  return (
    <section className="card" aria-labelledby="share-title">
      <h3 id="share-title">Chia sẻ cho nhà tuyển dụng</h3>
      <p className="small muted">
        Nhà tuyển dụng mở link hoặc quét mã QR là thấy kết quả xác thực ngay trên Verifier Tool — không cần ví, không mất
        phí. Phần sau dấu <code>#</code> (salt, khóa bảng điểm) không bao giờ được trình duyệt gửi lên máy chủ; chỉ gửi
        link cho đúng nơi bạn ứng tuyển.
      </p>
      {warning && <p className="notice warn">{warning}</p>}

      <fieldset className="share-options">
        <legend className="field-label">Kèm theo link</legend>
        <label className="check">
          <input
            type="checkbox"
            checked={withSalt}
            disabled={!secret}
            onChange={(e) => setIncludeSalt(e.target.checked)}
          />
          <span>Salt — cho phép nhà tuyển dụng đối chiếu {hasGpa ? "CCCD / GPA" : "CCCD"} bạn khai trong hồ sơ</span>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={withKey}
            disabled={!secret?.transcriptKey}
            onChange={(e) => setIncludeKey(e.target.checked)}
          />
          <span>Khóa bảng điểm — cho phép nhà tuyển dụng giải mã và xem bảng điểm</span>
        </label>
        {!secret && <p className="small muted">Nhập gói bí mật ở trên để chọn kèm salt và khóa bảng điểm.</p>}
        {secret && !secret.transcriptKey && <p className="small muted">Chứng chỉ này không kèm bảng điểm.</p>}
      </fieldset>

      <div className="share-body">
        <div className="secret-qr">
          <QRCodeSVG value={link} size={216} marginSize={2} title={`Mã QR chia sẻ chứng chỉ ${credential.credentialNo}`} />
        </div>
        <div className="share-link">
          <label htmlFor="share-link" className="field-label">
            Link chia sẻ
          </label>
          <input
            id="share-link"
            className="input"
            readOnly
            value={link}
            onFocus={(e) => e.currentTarget.select()}
            spellCheck={false}
          />
          <div className="actions">
            <button type="button" className="btn" onClick={() => copy(link)}>
              Sao chép link
            </button>
            <a className="btn btn-outline" href={link} target="_blank" rel="noreferrer">
              Mở thử trong Verifier ↗
            </a>
            <span className="small muted" role="status">
              {copied === "ok" && "Đã sao chép link"}
              {copied === "error" && "Trình duyệt không cho sao chép — hãy chọn và chép link thủ công"}
            </span>
          </div>
          <p className="small muted">Link gồm: {parts.join(", ")}.</p>
        </div>
      </div>
    </section>
  );
}
