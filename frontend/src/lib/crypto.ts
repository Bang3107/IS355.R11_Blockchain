import { hexlify, solidityPackedKeccak256 } from "ethers";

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

const AES_KEY_BYTES = 32;
const AES_IV_BYTES = 12;
const SALT_BYTES = 32;

/**
 * Chuẩn hóa số CCCD: bỏ mọi khoảng trắng, phải đúng 12 chữ số, ngược lại ném lỗi.
 * VD: " 079 205 001 234 " → "079205001234"
 */
export function normalizeCitizenId(raw: string): string {
  const id = raw.replace(/\s+/g, "");
  if (!/^\d{12}$/.test(id)) {
    throw new Error("Số CCCD phải gồm đúng 12 chữ số");
  }
  return id;
}

/**
 * Định dạng GPA thống nhất trước khi băm: 2 chữ số thập phân + "/" + thang điểm.
 * VD: formatGpa(3.45, 4) → "3.45/4" ; formatGpa(8.5, 10) → "8.50/10"
 */
export function formatGpa(value: number, scale: 4 | 10): string {
  if (!Number.isFinite(value) || value < 0 || value > scale) {
    throw new Error(`GPA phải nằm trong khoảng 0 – ${scale}`);
  }
  return `${value.toFixed(2)}/${scale}`;
}

/** Sinh salt ngẫu nhiên 32 byte dạng hex 0x… (64 ký tự). */
export function generateSalt(): string {
  return hexlify(crypto.getRandomValues(new Uint8Array(SALT_BYTES)));
}

/**
 * Băm một trường dữ liệu cá nhân — khớp contract test, seed script và backend:
 *   keccak256(abi.encodePacked(bytes32 salt, string `${label}:${value}`))
 *
 * Test vector (salt = 0x11…11, 32 byte):
 *   CCCD "079205001234" → 0x30c29bcb0d91e2372197bc596ba1cb94df6fca8ff39c173ae78d6ff11ab3c789
 *   GPA  "3.45/4"       → 0x0665cc1dad35a95eb18f81e7bff1af02e032e183a95826755fb85fc5de3d42b9
 */
export function hashPersonalField(salt: string, label: PersonalFieldLabel, value: string): string {
  if (!/^0x[0-9a-fA-F]{64}$/.test(salt)) {
    throw new Error("Salt không hợp lệ (phải là 32 byte dạng hex 0x…)");
  }
  return solidityPackedKeccak256(["bytes32", "string"], [salt, `${label}:${value}`]);
}

/**
 * Đối chiếu giá trị ứng viên khai (CCCD/GPA) với hash on-chain — dùng ở Verifier khi link có salt.
 * Tự chuẩn hóa CCCD; GPA phải truyền chuỗi đã định dạng (formatGpa) hoặc đúng dạng "3.45/4".
 */
export function matchesPersonalHash(salt: string, label: PersonalFieldLabel, value: string, onChainHash: string): boolean {
  const normalized = label === "CCCD" ? normalizeCitizenId(value) : value.trim();
  return hashesEqual(hashPersonalField(salt, label, normalized), onChainHash);
}

/** Salt hợp lệ: 32 byte dạng hex 0x… */
export function isValidSalt(salt: string): boolean {
  return /^0x[0-9a-fA-F]{64}$/.test(salt.trim());
}

/**
 * Đọc GPA người dùng gõ ("3.45", "3,45", "3.45/4") → số. Trả null nếu không phải số.
 * Phần "/thang điểm" (nếu có) bị bỏ qua — thang điểm chọn riêng.
 */
export function parseGpaInput(raw: string): number | null {
  const text = raw.trim().split("/")[0].trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  return Number(text);
}

/** match: khớp · mismatch: không khớp · not-applicable: chứng chỉ không lưu trường này (hash = 0x00…00) */
export type PersonalFieldResult = "match" | "mismatch" | "not-applicable";

export interface PersonalDataResult {
  /** null = người dùng không nhập CCCD */
  cccd: PersonalFieldResult | null;
  /** null = người dùng không nhập GPA */
  gpa: PersonalFieldResult | null;
}

const ZERO_HASH = "0x" + "0".repeat(64);

/**
 * Đối chiếu CCCD/GPA ứng viên khai với hash on-chain (Verifier, link có salt #s=…).
 * Chạy hoàn toàn trên trình duyệt — CCCD/GPA không gửi đi đâu.
 * Ném lỗi tiếng Việt nếu salt / CCCD / GPA sai định dạng.
 */
export function checkPersonalData(
  salt: string,
  onChain: { citizenIdHash: string; gpaHash: string },
  input: { citizenId?: string | null; gpa?: { value: number; scale: 4 | 10 } | null },
): PersonalDataResult {
  if (!isValidSalt(salt)) throw new Error("Salt không hợp lệ (phải là 32 byte dạng hex 0x…)");
  const s = salt.trim();

  const compare = (label: PersonalFieldLabel, value: string, hash: string): PersonalFieldResult =>
    hashesEqual(hash, ZERO_HASH) ? "not-applicable" : hashesEqual(hashPersonalField(s, label, value), hash) ? "match" : "mismatch";

  return {
    cccd: input.citizenId?.trim() ? compare("CCCD", normalizeCitizenId(input.citizenId), onChain.citizenIdHash) : null,
    gpa: input.gpa ? compare("GPA", formatGpa(input.gpa.value, input.gpa.scale), onChain.gpaHash) : null,
  };
}

/**
 * SHA-256 của nội dung file, trả về hex 0x… (64 ký tự thường) — dùng cho documentHash.
 * Test vector: SHA-256 của chuỗi UTF-8 "VeriCred sample diploma"
 *   → 0x92d6ad396927fe134d7966dd547271b03a2daaca5c3cfb6415567876e9f66d35
 */
export async function sha256File(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return hexlify(new Uint8Array(digest));
}

/** So sánh 2 hash hex không phân biệt hoa/thường. */
export function hashesEqual(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

export interface IntegrityResult {
  /** true nếu SHA-256 của file trùng documentHash on-chain */
  match: boolean;
  /** SHA-256 tính được từ file (hex 0x…) */
  actual: string;
  expected: string;
}

/**
 * Kiểm tra toàn vẹn: SHA-256(file) so với documentHash on-chain.
 * Dùng cho cả file tải từ IPFS (Retrieve) và file PDF ứng viên gửi qua email (kéo-thả).
 * Sửa dù chỉ 1 byte → match = false.
 */
export async function checkFileIntegrity(file: Blob, expectedHash: string): Promise<IntegrityResult> {
  const actual = await sha256File(file);
  return { match: hashesEqual(actual, expectedHash), actual, expected: expectedHash };
}

/**
 * Mã hóa file bằng AES-GCM 256-bit (WebCrypto): khóa + IV 12 byte ngẫu nhiên cho mỗi file.
 * Ciphertext trả về đã gồm auth tag 16 byte → sai khóa hoặc file bị sửa thì giải mã thất bại.
 */
export async function encryptFile(file: Blob): Promise<EncryptedFile> {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(AES_IV_BYTES));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, await file.arrayBuffer());
  const rawKey = new Uint8Array(await crypto.subtle.exportKey("raw", key));

  return {
    blob: new Blob([cipher], { type: "application/octet-stream" }),
    keyB64: toBase64Url(rawKey),
    ivB64: toBase64Url(iv),
  };
}

/**
 * Giải mã file đã mã hóa bằng encryptFile(). Sai khóa / file bị sửa → lỗi tiếng Việt dễ hiểu.
 */
export async function decryptFile(cipher: Blob, keyB64: string, ivB64: string, mimeType: string): Promise<Blob> {
  let rawKey: Uint8Array<ArrayBuffer>;
  let iv: Uint8Array<ArrayBuffer>;
  try {
    rawKey = fromBase64Url(keyB64);
    iv = fromBase64Url(ivB64);
  } catch {
    throw new Error("Khóa giải mã hoặc IV không đúng định dạng");
  }
  if (rawKey.length !== AES_KEY_BYTES) throw new Error("Khóa giải mã không hợp lệ (phải là khóa AES 256 bit)");
  if (iv.length !== AES_IV_BYTES) throw new Error("IV không hợp lệ (phải là 12 byte)");

  const key = await crypto.subtle.importKey("raw", rawKey, { name: "AES-GCM" }, false, ["decrypt"]);
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, await cipher.arrayBuffer());
    return new Blob([plain], { type: mimeType });
  } catch (err) {
    if (err instanceof Error && err.name === "OperationError") {
      throw new Error("Khóa giải mã không đúng hoặc file bảng điểm đã bị thay đổi");
    }
    throw err;
  }
}

/** Uint8Array → base64url (không padding), an toàn để đặt trong URL fragment / JSON. */
export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** base64url (có hoặc không padding) → Uint8Array. Ném lỗi nếu chuỗi không hợp lệ. */
export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]*={0,2}$/.test(text)) throw new Error("Chuỗi base64url không hợp lệ");
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  const binary = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "="));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
