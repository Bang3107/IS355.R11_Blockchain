import { ZeroAddress, ZeroHash, getAddress, isAddress } from "ethers";
import { useCallback, useEffect, useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";

import TxStatus from "../components/TxStatus";
import { CHAIN, explorerAddressUrl } from "../config";
import { getRegistry } from "../lib/contracts";
import { contractErrorMessage } from "../lib/errors";
import { formatDate, normalizeWebsite, safeHttpUrl } from "../lib/format";
import { useTx } from "../lib/tx";
import {
  ALLOWED_CREDENTIAL_TYPES,
  CREDENTIAL_TYPE_LABEL,
  ISSUER_TYPE_LABEL,
  IssuerType,
  parseIssuer,
  type Issuer,
} from "../lib/types";
import { shortenAddress, useWallet } from "../lib/wallet";

/**
 * Trang quản trị (Tiêu chí 1 — phân quyền): định danh ví nào là "Cơ sở giáo dục" / "Doanh nghiệp".
 * Hợp đồng: CredentialRegistry.addIssuer / removeIssuer / getIssuerAccounts / getIssuer / hasRole.
 *  - Ai cũng xem được danh sách (RPC chỉ-đọc, không cần ví).
 *  - Chỉ ví có DEFAULT_ADMIN_ROLE (ví đã deploy hợp đồng) mới thấy form thêm và nút gỡ / kích hoạt lại.
 */

/** DEFAULT_ADMIN_ROLE của OpenZeppelin AccessControl = bytes32(0) */
const DEFAULT_ADMIN_ROLE = ZeroHash;
const NAME_MAX_LENGTH = 120;
const ISSUER_TYPES: IssuerType[] = [IssuerType.Education, IssuerType.Enterprise];

type Load<T> = { state: "loading" } | { state: "ok"; data: T } | { state: "error"; message: string };
type AdminCheck = "admin" | "not-admin" | "error";

interface IssuerDraft {
  account: string;
  name: string;
  issuerType: IssuerType;
  website: string;
}

const EMPTY_DRAFT: IssuerDraft = { account: "", name: "", issuerType: IssuerType.Education, website: "" };

export default function AdminPage() {
  const wallet = useWallet();
  const [issuers, setIssuers] = useState<Load<Issuer[]>>({ state: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [adminCheck, setAdminCheck] = useState<{ address: string; result: AdminCheck } | null>(null);
  const [draft, setDraft] = useState<IssuerDraft>(EMPTY_DRAFT);
  const formRef = useRef<HTMLElement>(null);

  const reload = useCallback(() => setReloadToken((n) => n + 1), []);

  // Danh sách issuer — đọc qua RPC chỉ-đọc, không cần ví
  useEffect(() => {
    let cancelled = false;
    loadIssuers()
      .then((data) => {
        if (!cancelled) setIssuers({ state: "ok", data });
      })
      .catch((err: unknown) => {
        if (!cancelled) setIssuers({ state: "error", message: contractErrorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  // Ví đang kết nối có DEFAULT_ADMIN_ROLE không
  useEffect(() => {
    const address = wallet.address;
    if (!address) return;
    let cancelled = false;
    getRegistry()
      .hasRole(DEFAULT_ADMIN_ROLE, address)
      .then((isAdmin: boolean) => {
        if (!cancelled) setAdminCheck({ address, result: isAdmin ? "admin" : "not-admin" });
      })
      .catch(() => {
        if (!cancelled) setAdminCheck({ address, result: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [wallet.address, reloadToken]);

  const access = wallet.address && adminCheck?.address === wallet.address ? adminCheck.result : null;
  const canManage = access === "admin" && wallet.isCorrectChain;
  const list = issuers.state === "ok" ? issuers.data : [];
  const activeCount = list.filter((i) => i.active).length;

  function startReactivate(issuer: Issuer) {
    setDraft({ account: issuer.account, name: issuer.name, issuerType: issuer.issuerType, website: issuer.website });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <>
      <h1>Quản trị đơn vị phát hành</h1>
      <p className="lead">
        Chỉ ví quản trị (DEFAULT_ADMIN_ROLE, tức ví đã deploy hợp đồng) mới thêm hoặc gỡ được trường học và doanh nghiệp
        tin cậy. Ai cũng xem được danh sách bên dưới.
      </p>

      <AdminAccess address={wallet.address} access={access} isCorrectChain={wallet.isCorrectChain} />

      {canManage && (
        <section className="card" ref={formRef} aria-labelledby="add-issuer-title">
          <h3 id="add-issuer-title">Thêm đơn vị phát hành</h3>
          <AddIssuerForm draft={draft} setDraft={setDraft} issuers={list} onDone={reload} />
        </section>
      )}

      <section className="card" aria-labelledby="issuer-list-title">
        <div className="card-head">
          <h3 id="issuer-list-title">Danh sách đơn vị phát hành</h3>
          {issuers.state === "ok" && (
            <span className="muted small">
              {list.length} đơn vị · {activeCount} đang hoạt động
            </span>
          )}
          <button type="button" className="btn-link" onClick={reload}>
            Tải lại
          </button>
        </div>
        {issuers.state === "loading" && <p className="muted">Đang tải danh sách…</p>}
        {issuers.state === "error" && (
          <p>
            <span className="badge error">Lỗi</span> {issuers.message}
          </p>
        )}
        {issuers.state === "ok" && (
          <IssuerTable issuers={list} canManage={canManage} onReactivate={startReactivate} onDone={reload} />
        )}
      </section>
    </>
  );
}

async function loadIssuers(): Promise<Issuer[]> {
  const registry = getRegistry();
  const accounts: string[] = await registry.getIssuerAccounts();
  const list = await Promise.all(accounts.map(async (account) => parseIssuer(account, await registry.getIssuer(account))));
  // Đang hoạt động lên trước; trong mỗi nhóm giữ thứ tự đăng ký
  return list.sort((x, y) => Number(y.active) - Number(x.active));
}

function allowedLabels(issuerType: IssuerType): string {
  return ALLOWED_CREDENTIAL_TYPES[issuerType].map((t) => CREDENTIAL_TYPE_LABEL[t]).join(", ");
}

function AdminAccess({
  address,
  access,
  isCorrectChain,
}: {
  address: string | null;
  access: AdminCheck | null;
  isCorrectChain: boolean;
}) {
  if (!address) {
    return (
      <p className="notice">
        Kết nối ví quản trị (nút “Kết nối ví” góc trên bên phải) để thêm hoặc gỡ đơn vị phát hành.
      </p>
    );
  }
  const short = <code>{shortenAddress(address)}</code>;
  if (access === null) return <p className="notice">Đang kiểm tra quyền của ví {short}…</p>;
  if (access === "error") {
    return (
      <p className="notice warn">
        Không kiểm tra được quyền của ví {short}. Kiểm tra node / RPC rồi bấm “Tải lại”.
      </p>
    );
  }
  if (access === "not-admin") {
    return (
      <p className="notice">
        Ví {short} không có quyền quản trị nên chỉ xem được danh sách. Quyền quản trị thuộc về ví đã deploy hợp đồng.
      </p>
    );
  }
  if (!isCorrectChain) {
    return (
      <p className="notice warn">
        Ví quản trị {short} đang ở sai mạng. Bấm “Sai mạng — đổi mạng” trên thanh trên cùng để chuyển sang {CHAIN.name}.
      </p>
    );
  }
  return <p className="notice ok">Ví {short} có quyền quản trị.</p>;
}

type DraftErrors = Partial<Record<keyof IssuerDraft, string>>;

function validateDraft(draft: IssuerDraft, existing: Issuer | undefined): DraftErrors {
  const errors: DraftErrors = {};
  const account = draft.account.trim();
  if (!account) errors.account = "Nhập địa chỉ ví của đơn vị";
  else if (!isAddress(account)) errors.account = "Địa chỉ ví không hợp lệ (0x + 40 ký tự hex; có chữ hoa thì phải đúng checksum)";
  else if (getAddress(account) === ZeroAddress) errors.account = "Không dùng địa chỉ 0x000…000";
  else if (existing?.active) errors.account = `Ví này đã là đơn vị phát hành đang hoạt động (${existing.name})`;

  const name = draft.name.trim();
  if (!name) errors.name = "Nhập tên đơn vị";
  else if (name.length > NAME_MAX_LENGTH) errors.name = `Tên tối đa ${NAME_MAX_LENGTH} ký tự`;

  try {
    normalizeWebsite(draft.website);
  } catch (err) {
    errors.website = (err as Error).message;
  }
  return errors;
}

function AddIssuerForm({
  draft,
  setDraft,
  issuers,
  onDone,
}: {
  draft: IssuerDraft;
  setDraft: Dispatch<SetStateAction<IssuerDraft>>;
  issuers: Issuer[];
  onDone: () => void;
}) {
  const wallet = useWallet();
  const tx = useTx();
  const [submitted, setSubmitted] = useState(false);

  const account = draft.account.trim();
  const existing = isAddress(account) ? issuers.find((i) => i.account.toLowerCase() === account.toLowerCase()) : undefined;
  const reactivating = existing !== undefined && !existing.active;
  const errors = validateDraft(draft, existing);
  // Lỗi "đã là issuer" hiện ngay khi dán địa chỉ; các lỗi khác chỉ hiện sau lần bấm gửi đầu tiên
  const accountError = submitted || existing?.active ? errors.account : undefined;
  const isDirty = draft.account !== "" || draft.name !== "" || draft.website !== "";

  function update<K extends keyof IssuerDraft>(key: K, value: IssuerDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    if (!tx.busy && tx.state.status !== "idle") tx.reset();
  }

  function clear() {
    setDraft(EMPTY_DRAFT);
    setSubmitted(false);
    tx.reset();
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    if (Object.values(errors).some(Boolean)) return;

    const name = draft.name.trim();
    const website = normalizeWebsite(draft.website);
    const receipt = await tx.run(reactivating ? `Kích hoạt lại ${name}` : `Thêm ${name}`, () =>
      getRegistry(wallet.requireSigner()).addIssuer(getAddress(account), name, draft.issuerType, website),
    );
    if (receipt) {
      setDraft(EMPTY_DRAFT);
      setSubmitted(false);
      onDone();
    }
  }

  return (
    <form className="form" onSubmit={(e) => void submit(e)} noValidate>
      <div className="field wide">
        <label htmlFor="issuer-account">Địa chỉ ví của đơn vị</label>
        <input
          id="issuer-account"
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="0x…"
          value={draft.account}
          onChange={(e) => update("account", e.target.value)}
          aria-invalid={accountError ? true : undefined}
          aria-describedby="issuer-account-msg"
        />
        {accountError ? (
          <p className="field-error" id="issuer-account-msg">
            {accountError}
          </p>
        ) : reactivating ? (
          <p className="field-hint" id="issuer-account-msg">
            Ví này từng bị gỡ quyền ({existing.name}). Gửi form sẽ kích hoạt lại với thông tin bên dưới.
          </p>
        ) : (
          <p className="field-hint" id="issuer-account-msg">
            Ví MetaMask mà trường / doanh nghiệp sẽ dùng để ký phát hành chứng chỉ.
          </p>
        )}
      </div>

      <div className="field wide">
        <label htmlFor="issuer-name">Tên đơn vị</label>
        <input
          id="issuer-name"
          type="text"
          placeholder="VD: Trường ĐH Công nghệ Thông tin - ĐHQG-HCM"
          value={draft.name}
          onChange={(e) => update("name", e.target.value)}
          aria-invalid={submitted && errors.name ? true : undefined}
          aria-describedby="issuer-name-msg"
        />
        {submitted && errors.name && (
          <p className="field-error" id="issuer-name-msg">
            {errors.name}
          </p>
        )}
      </div>

      <div className="field">
        <label htmlFor="issuer-type">Loại đơn vị</label>
        <select
          id="issuer-type"
          value={draft.issuerType}
          onChange={(e) => update("issuerType", Number(e.target.value) as IssuerType)}
          aria-describedby="issuer-type-msg"
        >
          {ISSUER_TYPES.map((t) => (
            <option key={t} value={t}>
              {ISSUER_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        <p className="field-hint" id="issuer-type-msg">
          Được cấp: {allowedLabels(draft.issuerType)}
        </p>
      </div>

      <div className="field">
        <label htmlFor="issuer-website">
          Website <span className="muted">(không bắt buộc)</span>
        </label>
        <input
          id="issuer-website"
          type="url"
          inputMode="url"
          placeholder="https://www.uit.edu.vn"
          value={draft.website}
          onChange={(e) => update("website", e.target.value)}
          aria-invalid={submitted && errors.website ? true : undefined}
          aria-describedby="issuer-website-msg"
        />
        {submitted && errors.website ? (
          <p className="field-error" id="issuer-website-msg">
            {errors.website}
          </p>
        ) : (
          <p className="field-hint" id="issuer-website-msg">
            Nhà tuyển dụng dùng website để đối chiếu đơn vị ngoài blockchain.
          </p>
        )}
      </div>

      <div className="actions">
        <button type="submit" className="btn" disabled={tx.busy}>
          {tx.busy ? "Đang xử lý…" : reactivating ? "Kích hoạt lại" : "Thêm đơn vị phát hành"}
        </button>
        {isDirty && (
          <button type="button" className="btn-link" onClick={clear} disabled={tx.busy}>
            Xóa form
          </button>
        )}
      </div>
      <TxStatus state={tx.state} />
    </form>
  );
}

function IssuerTable({
  issuers,
  canManage,
  onReactivate,
  onDone,
}: {
  issuers: Issuer[];
  canManage: boolean;
  onReactivate: (issuer: Issuer) => void;
  onDone: () => void;
}) {
  const wallet = useWallet();
  const tx = useTx();
  const [confirming, setConfirming] = useState<string | null>(null);

  async function remove(issuer: Issuer) {
    const receipt = await tx.run(`Gỡ quyền ${issuer.name}`, () =>
      getRegistry(wallet.requireSigner()).removeIssuer(issuer.account),
    );
    setConfirming(null);
    if (receipt) onDone();
  }

  if (issuers.length === 0) {
    return (
      <p className="muted">
        Chưa có đơn vị phát hành nào.{" "}
        {canManage ? "Thêm đơn vị đầu tiên bằng form ở trên." : "Quản trị viên cần thêm đơn vị trước khi phát hành chứng chỉ."}
      </p>
    );
  }

  return (
    <>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Đơn vị</th>
              <th scope="col">Loại</th>
              <th scope="col">Ví</th>
              <th scope="col">Trạng thái</th>
              <th scope="col">Ngày đăng ký</th>
              {canManage && (
                <th scope="col">
                  <span className="sr-only">Thao tác</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {issuers.map((issuer) => {
              const site = safeHttpUrl(issuer.website);
              return (
                <tr key={issuer.account} className={issuer.active ? undefined : "inactive"}>
                  <td>
                    <strong>{issuer.name}</strong>
                    {site && (
                      <div className="small">
                        <a href={site.href} target="_blank" rel="noreferrer">
                          {site.host}
                        </a>
                      </div>
                    )}
                  </td>
                  <td>
                    {ISSUER_TYPE_LABEL[issuer.issuerType]}
                    <div className="muted small">Cấp: {allowedLabels(issuer.issuerType)}</div>
                  </td>
                  <td>
                    <AddressLink address={issuer.account} />
                  </td>
                  <td>
                    {issuer.active ? (
                      <span className="badge ok">Đang hoạt động</span>
                    ) : (
                      <span className="badge warn">Đã gỡ quyền</span>
                    )}
                  </td>
                  <td className="nowrap">{formatDate(issuer.registeredAt)}</td>
                  {canManage && (
                    <td className="row-actions">
                      {!issuer.active ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => onReactivate(issuer)}
                          disabled={tx.busy}
                        >
                          Kích hoạt lại
                        </button>
                      ) : confirming === issuer.account ? (
                        <div className="confirm">
                          <span>Gỡ quyền phát hành? Chứng chỉ đã cấp vẫn giữ nguyên.</span>
                          <div className="actions tight">
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() => void remove(issuer)}
                              disabled={tx.busy}
                            >
                              {tx.busy ? "Đang gỡ…" : "Xác nhận gỡ"}
                            </button>
                            <button type="button" className="btn-link" onClick={() => setConfirming(null)} disabled={tx.busy}>
                              Hủy
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => {
                            tx.reset();
                            setConfirming(issuer.account);
                          }}
                          disabled={tx.busy}
                        >
                          Gỡ quyền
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
      <TxStatus state={tx.state} />
    </>
  );
}

function AddressLink({ address }: { address: string }) {
  const url = explorerAddressUrl(address);
  const code = <code title={address}>{shortenAddress(address, 6)}</code>;
  return url ? (
    <a href={url} target="_blank" rel="noreferrer">
      {code}
    </a>
  ) : (
    code
  );
}
