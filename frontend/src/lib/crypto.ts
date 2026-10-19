import { todo } from "./todo";

/*
 * Băm & mã hóa dữ liệu cá nhân phía trình duyệt — Tiêu chí 2 (mã hóa) + 3 · Phụ trách: Bảo
 * Đặc tả đầy đủ: docs/04-ipfs-va-bao-mat-du-lieu.md
 *
 * Nguyên tắc: dữ liệu nhạy cảm (CCCD, GPA, bảng điểm) KHÔNG rời trình duyệt ở dạng rõ.
 * On-chain chỉ lưu hash có salt; bảng điểm được mã hóa AES-GCM trước khi upload IPFS.
 */

export type PersonalFieldLabel = "CCCD" | "GPA";

export interface EncryptedFile {
  /** Ciphertext (đã gồm auth tag 16 byte của AES-GCM) — đây là thứ được upload lên IPFS */
  blob: Blob;
  /** Khóa AES-256 dạng base64url — CHỈ nằm trong "gói bí mật"/link chia sẻ, không lên IPFS/chain */
  keyB64: string;
  /** IV 12 byte dạng base64url — công khai, lưu trong metadata JSON */
  ivB64: string;
}

/**
 * TODO(bao): Chuẩn hóa số CCCD: bỏ khoảng trắng, phải đúng 12 chữ số, ngược lại ném lỗi.
 * VD: " 079 205 001 234 " → "079205001234"
 */
export function normalizeCitizenId(raw: string): string {
  return todo("bao", "normalizeCitizenId()", raw);
}

/**
 * TODO(bao): Định dạng GPA thống nhất trước khi băm: 2 chữ số thập phân + "/" + thang điểm.
 * VD: formatGpa(3.45, 4) → "3.45/4" ; formatGpa(8.5, 10) → "8.50/10"
 */
export function formatGpa(value: number, scale: 4 | 10): string {
  return todo("bao", "formatGpa()", value, scale);
}

/**
 * TODO(bao): Sinh salt ngẫu nhiên 32 byte dạng hex 0x… (crypto.getRandomValues hoặc ethers.randomBytes).
 */
export function generateSalt(): string {
  return todo("bao", "generateSalt()");
}

/**
 * TODO(bao): Băm một trường dữ liệu cá nhân — PHẢI khớp contract test, seed script và backend:
 *   keccak256(abi.encodePacked(bytes32 salt, string `${label}:${value}`))
 *   = ethers.solidityPackedKeccak256(["bytes32", "string"], [salt, `${label}:${value}`])
 *
 * Test vector (salt = 0x11…11, 32 byte):
 *   CCCD "079205001234" → 0x30c29bcb0d91e2372197bc596ba1cb94df6fca8ff39c173ae78d6ff11ab3c789
 *   GPA  "3.45/4"       → 0x0665cc1dad35a95eb18f81e7bff1af02e032e183a95826755fb85fc5de3d42b9
 */
export function hashPersonalField(salt: string, label: PersonalFieldLabel, value: string): string {
  return todo("bao", "hashPersonalField()", salt, label, value);
}

/**
 * TODO(bao): SHA-256 của nội dung file, trả về hex 0x… (64 ký tự) — dùng cho documentHash.
 *   crypto.subtle.digest("SHA-256", await file.arrayBuffer())
 * Test vector: SHA-256 của chuỗi UTF-8 "VeriCred sample diploma"
 *   → 0x92d6ad396927fe134d7966dd547271b03a2daaca5c3cfb6415567876e9f66d35
 */
export async function sha256File(file: Blob): Promise<string> {
  return todo("bao", "sha256File()", file);
}

/**
 * TODO(bao): Mã hóa file bằng AES-GCM 256-bit (WebCrypto):
 *  - generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]), IV ngẫu nhiên 12 byte
 *  - encrypt → Blob ciphertext; exportKey("raw") → base64url
 */
export async function encryptFile(file: Blob): Promise<EncryptedFile> {
  return todo("bao", "encryptFile()", file);
}

/**
 * TODO(bao): Giải mã file đã mã hóa bằng encryptFile(); sai khóa → WebCrypto ném OperationError,
 * hãy đổi thành thông báo dễ hiểu ("Khóa giải mã không đúng").
 */
export async function decryptFile(cipher: Blob, keyB64: string, ivB64: string, mimeType: string): Promise<Blob> {
  return todo("bao", "decryptFile()", cipher, keyB64, ivB64, mimeType);
}
