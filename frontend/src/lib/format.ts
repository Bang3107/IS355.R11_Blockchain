/*
 * Chuẩn hóa & định dạng dùng chung cho mọi trang.
 */

export const CREDENTIAL_NO_MAX_LENGTH = 64;

/**
 * Chuẩn hóa số hiệu bằng/chứng chỉ — LUÔN gọi trước khi ghi lên chain và trước khi tra cứu.
 * Hợp đồng so khớp từng byte (keccak256(bytes(credentialNo))), nên " uit-2026-001 " và "UIT-2026-001"
 * phải ra cùng một chuỗi, nếu không Verifier sẽ báo "Không tồn tại".
 *   - Unicode NFC (bàn phím / macOS có thể gửi chữ có dấu ở dạng tổ hợp)
 *   - bỏ khoảng trắng đầu/cuối, gộp khoảng trắng liên tiếp thành 1
 *   - viết hoa
 * Dùng ở: Issuer Portal (prepareIssuance), Verifier (ô nhập + link chia sẻ), Portfolio.
 */
export function normalizeCredentialNo(raw: string): string {
  return raw.normalize("NFC").trim().replace(/\s+/g, " ").toUpperCase();
}

/** Lỗi của số hiệu ĐÃ chuẩn hóa (null = hợp lệ) — dùng cho form phát hành và ô nhập ở Verifier. */
export function credentialNoError(normalized: string): string | null {
  if (!normalized) return "Nhập số hiệu chứng chỉ";
  if (normalized.length > CREDENTIAL_NO_MAX_LENGTH) return `Số hiệu tối đa ${CREDENTIAL_NO_MAX_LENGTH} ký tự`;
  return null;
}

const TZ = "Asia/Ho_Chi_Minh";
const DATE_FORMAT = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
const TIME_FORMAT = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Unix timestamp (giây) từ contract → "17/11/2026" theo giờ Việt Nam; 0 → "—". */
export function formatDate(unixSeconds: number | bigint): string {
  const s = Number(unixSeconds);
  return s > 0 ? DATE_FORMAT.format(s * 1000) : "—";
}

/** Unix timestamp (giây) → "17/11/2026 00:30" theo giờ Việt Nam; 0 → "—". */
export function formatDateTime(unixSeconds: number | bigint): string {
  const s = Number(unixSeconds);
  return s > 0 ? `${DATE_FORMAT.format(s * 1000)} ${TIME_FORMAT.format(s * 1000)}` : "—";
}

/**
 * Chuẩn hóa website người dùng nhập: thêm "https://" nếu thiếu; trống → "".
 * Ném lỗi tiếng Việt nếu không phải URL http(s) hợp lệ.
 */
export function normalizeWebsite(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  const url = safeHttpUrl(withScheme);
  if (!url || !(url.hostname.includes(".") || url.hostname === "localhost")) {
    throw new Error("Website không hợp lệ (VD: https://www.uit.edu.vn)");
  }
  return withScheme;
}

/**
 * URL chỉ khi là http/https — dùng trước khi gắn dữ liệu on-chain vào href
 * (chặn "javascript:…" và các scheme lạ).
 */
export function safeHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}
