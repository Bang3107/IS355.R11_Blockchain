import { BrowserProvider, getAddress } from "ethers";

import { BACKEND_URL, CHAIN_ID, IPFS_GATEWAY } from "../config";
import { checkFileIntegrity, type IntegrityResult } from "./crypto";
import { getAuthorizedAccounts, getInjectedEthereum, walletErrorMessage } from "./wallet";

/*
 * Upload/tải file IPFS — Tiêu chí 3 · Phụ trách: Bảo
 * Frontend KHÔNG gọi Pinata trực tiếp (repo public, JWT không được nằm trong bundle):
 * mọi upload đi qua backend FastAPI → Pinata. Xem backend/README.md và docs/04.
 *
 * RBAC: backend chỉ nhận upload từ ví đơn vị phát hành (isTrustedIssuer on-chain). Trước khi upload,
 * trình duyệt xin MetaMask ký một thông điệp có thời gian (personal_sign) và gửi kèm 3 header
 * X-Upload-Address / X-Upload-Issued-At / X-Upload-Signature — xem backend/app/services/upload_auth.py.
 */

export interface UploadResult {
  cid: string;
  size: number;
  /** SHA-256 (hex 0x…) do backend tính trên đúng byte đã upload */
  sha256: string;
  gatewayUrl: string;
}

/** Thời gian chờ tối đa khi tải từ gateway IPFS (gateway công cộng có thể chậm lần đầu). */
export const IPFS_FETCH_TIMEOUT_MS = 20_000;

/** URL tải nội dung `cid` qua gateway cấu hình trong VITE_IPFS_GATEWAY. Nhận cả dạng "ipfs://<cid>". */
export function ipfsUrl(cid: string): string {
  return `${IPFS_GATEWAY}${cid.replace(/^ipfs:\/\//, "")}`;
}

// ── Xác thực upload bằng chữ ký ví (RBAC) ─────────────────────────────────

/** Thời hạn chữ ký — khớp UPLOAD_AUTH_TTL_SECONDS (upload_auth_ttl_seconds) ở backend. */
export const UPLOAD_AUTH_TTL_SECONDS = 300;
/** Ký lại sớm hơn hạn 60 giây để không hết hạn giữa chừng khi upload file lớn. */
const UPLOAD_AUTH_REFRESH_MARGIN = 60;

export interface UploadAuth {
  /** Địa chỉ ví đơn vị phát hành (checksum) */
  address: string;
  /** Thời điểm ký, Unix giây */
  issuedAt: number;
  /** Chữ ký EIP-191 (personal_sign) của buildUploadAuthMessage() */
  signature: string;
}

export type UploadAuthProvider = () => Promise<UploadAuth>;

/** Thông điệp ví ký — PHẢI trùng từng ký tự với build_upload_message() ở backend. */
export function buildUploadAuthMessage(address: string, chainId: number, issuedAt: number): string {
  return [
    "VeriCred: xác nhận quyền upload lên IPFS",
    `Ví: ${getAddress(address)}`,
    `Chain ID: ${chainId}`,
    `Thời điểm: ${issuedAt}`,
  ].join("\n");
}

let cachedAuth: UploadAuth | null = null;

/**
 * Mặc định: ký bằng tài khoản MetaMask đang chọn. Chữ ký được dùng lại trong ~4 phút
 * → một lần phát hành (file bằng + bảng điểm + metadata) chỉ phải ký 1 lần.
 */
export const metamaskUploadAuth: UploadAuthProvider = async () => {
  const ethereum = getInjectedEthereum();
  if (!ethereum) throw new Error("Cần MetaMask của đơn vị phát hành để upload lên IPFS");
  const [account] = await getAuthorizedAccounts(ethereum);
  if (!account) throw new Error("Hãy kết nối ví đơn vị phát hành trước khi upload lên IPFS");

  const address = getAddress(account);
  const now = Math.floor(Date.now() / 1000);
  if (cachedAuth?.address === address && now - cachedAuth.issuedAt < UPLOAD_AUTH_TTL_SECONDS - UPLOAD_AUTH_REFRESH_MARGIN) {
    return cachedAuth;
  }
  try {
    const signer = await new BrowserProvider(ethereum).getSigner(address);
    const signature = await signer.signMessage(buildUploadAuthMessage(address, CHAIN_ID, now));
    cachedAuth = { address, issuedAt: now, signature };
    return cachedAuth;
  } catch (err) {
    throw new Error(`Không ký được xác nhận upload: ${walletErrorMessage(err)}`);
  }
};

let authProvider: UploadAuthProvider = metamaskUploadAuth;

/** Đổi cách lấy chữ ký (dùng trong test); null → quay về MetaMask. */
export function setUploadAuthProvider(provider: UploadAuthProvider | null): void {
  authProvider = provider ?? metamaskUploadAuth;
  clearUploadAuth();
}

/** Quên chữ ký đã lưu (VD sau khi đổi tài khoản hoặc backend báo hết hạn). */
export function clearUploadAuth(): void {
  cachedAuth = null;
}

function authHeaders(auth: UploadAuth): Record<string, string> {
  return {
    "X-Upload-Address": auth.address,
    "X-Upload-Issued-At": String(auth.issuedAt),
    "X-Upload-Signature": auth.signature,
  };
}

/**
 * Upload 1 file (bằng PDF/ảnh, hoặc bảng điểm ĐÃ mã hóa) qua backend.
 *   POST `${BACKEND_URL}/api/ipfs/file` — multipart/form-data: file, name
 */
export async function uploadFile(file: Blob, name: string): Promise<UploadResult> {
  const form = new FormData();
  form.append("file", file, name);
  form.append("name", name);
  return postToBackend("/api/ipfs/file", { method: "POST", body: form });
}

/**
 * Upload metadata JSON qua backend (backend validate theo shared/schemas trước khi pin).
 *   POST `${BACKEND_URL}/api/ipfs/json` — body: { name, content }
 */
export async function uploadJson(content: unknown, name: string): Promise<UploadResult> {
  return postToBackend("/api/ipfs/json", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, content }),
  });
}

/**
 * Tải nội dung theo CID qua gateway (Retrieve ở Verifier Tool / xem bảng điểm ở Portfolio).
 * Có timeout; lỗi mạng / HTTP → ném Error tiếng Việt.
 */
export async function fetchFromIpfs(cid: string, timeoutMs = IPFS_FETCH_TIMEOUT_MS): Promise<Blob> {
  if (!cid) throw new Error("Chứng chỉ không có CID để tải từ IPFS");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(ipfsUrl(cid), { signal: controller.signal });
  } catch (err) {
    if (controller.signal.aborted) {
      throw new Error(`Gateway IPFS không phản hồi sau ${Math.round(timeoutMs / 1000)} giây, vui lòng thử lại`);
    }
    throw new Error(`Không tải được nội dung từ IPFS: ${(err as Error).message}`);
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    throw new Error(
      res.status === 404
        ? `Không tìm thấy nội dung CID ${cid} trên IPFS`
        : `Gateway IPFS trả lỗi HTTP ${res.status} khi tải CID ${cid}`,
    );
  }
  return res.blob();
}

/** Tải và parse JSON (VD metadata chứng chỉ) theo CID. */
export async function fetchJsonFromIpfs<T = unknown>(cid: string): Promise<T> {
  const blob = await fetchFromIpfs(cid);
  try {
    return JSON.parse(await blob.text()) as T;
  } catch {
    throw new Error(`Nội dung CID ${cid} không phải JSON hợp lệ`);
  }
}

export interface RetrieveResult extends IntegrityResult {
  /** File bằng gốc tải từ IPFS — tạo URL.createObjectURL(file) để xem/tải xuống */
  file: Blob;
}

/**
 * Retrieve (Verifier): tải file bằng gốc theo documentCID trong contract rồi so SHA-256 với documentHash on-chain.
 */
export async function retrieveAndVerifyDocument(documentCID: string, documentHash: string): Promise<RetrieveResult> {
  const file = await fetchFromIpfs(documentCID);
  return { file, ...(await checkFileIntegrity(file, documentHash)) };
}

async function postToBackend(path: string, init: RequestInit): Promise<UploadResult> {
  // Lần 2 chỉ chạy khi backend báo 401 (chữ ký cũ hết hạn) → ký lại đúng 1 lần
  for (let attempt = 0; ; attempt++) {
    const auth = await authProvider();
    let res: Response;
    try {
      res = await fetch(`${BACKEND_URL}${path}`, {
        ...init,
        headers: { ...(init.headers as Record<string, string> | undefined), ...authHeaders(auth) },
      });
    } catch {
      throw new Error(`Không kết nối được backend (${BACKEND_URL}) — backend đã chạy chưa?`);
    }
    if (res.status === 401 && attempt === 0) {
      clearUploadAuth();
      continue;
    }
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(backendErrorMessage(res.status, body));
    }
    return body as UploadResult;
  }
}

/** Rút thông báo lỗi từ `detail` của FastAPI (chuỗi, {message, errors} hoặc danh sách lỗi validate). */
export function backendErrorMessage(status: number, body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail.map((d: { loc?: unknown[]; msg?: string }) => `${(d.loc ?? []).join(".")}: ${d.msg}`).join("; ");
  }
  if (detail && typeof detail === "object") {
    const { message, errors } = detail as { message?: string; errors?: string[] };
    return [message, ...(errors ?? [])].filter(Boolean).join(" — ");
  }
  return `Backend trả lỗi HTTP ${status}`;
}
