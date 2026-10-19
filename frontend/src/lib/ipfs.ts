import { BACKEND_URL, IPFS_GATEWAY } from "../config";
import { todo } from "./todo";

/*
 * Upload/tải file IPFS — Tiêu chí 3 · Phụ trách: Bảo
 * Frontend KHÔNG gọi Pinata trực tiếp (repo public, JWT không được nằm trong bundle):
 * mọi upload đi qua backend FastAPI → Pinata. Xem backend/README.md và docs/04.
 */

export interface UploadResult {
  cid: string;
  size: number;
  /** SHA-256 (hex 0x…) do backend tính trên đúng byte đã upload */
  sha256: string;
  gatewayUrl: string;
}

/** URL tải nội dung `cid` qua gateway cấu hình trong VITE_IPFS_GATEWAY. */
export function ipfsUrl(cid: string): string {
  return `${IPFS_GATEWAY}${cid}`;
}

/**
 * TODO(bao): Upload 1 file (bằng PDF/ảnh, hoặc bảng điểm ĐÃ mã hóa) qua backend.
 *   POST `${BACKEND_URL}/api/ipfs/file` — multipart/form-data: file, name
 *   → 200 { cid, size, sha256, gatewayUrl } ; lỗi → ném Error với `detail` từ backend.
 */
export async function uploadFile(file: Blob, name: string): Promise<UploadResult> {
  return todo("bao", "uploadFile()", BACKEND_URL, file, name);
}

/**
 * TODO(bao): Upload metadata JSON qua backend (backend validate theo shared/schemas).
 *   POST `${BACKEND_URL}/api/ipfs/json` — body: { name, content }
 */
export async function uploadJson(content: unknown, name: string): Promise<UploadResult> {
  return todo("bao", "uploadJson()", content, name);
}

/**
 * TODO(bao): Tải nội dung theo CID qua gateway (dùng cho Retrieve ở Verifier Tool).
 *  - fetch(ipfsUrl(cid)) có timeout (AbortController ~20s), !res.ok → ném lỗi rõ ràng.
 */
export async function fetchFromIpfs(cid: string): Promise<Blob> {
  return todo("bao", "fetchFromIpfs()", cid);
}
