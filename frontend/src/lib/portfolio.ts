import { fromBase64Url, isValidSalt } from "./crypto";
import { credentialNoError, normalizeCredentialNo } from "./format";
import type { SecretBundle } from "./share";
import { CredentialStatus, type Credential } from "./types";

/*
 * Logic thuần của User Portfolio — Tiêu chí 2 · Phụ trách: Hương (LH-5)
 * Người học kết nối ví → getCredentialsByHolder() → danh sách chứng chỉ; nhập “gói bí mật” do Issuer Portal tạo
 * (dán JSON / chọn file / quét QR) → lưu trên trình duyệt → tạo link + QR chia sẻ cho nhà tuyển dụng (lib/share.ts).
 * Tách khỏi PortfolioPage để test bằng vitest (không cần trình duyệt / blockchain).
 */

/** Khóa AES-256-GCM của bảng điểm = 32 byte (lib/crypto.ts encryptFile). */
const TRANSCRIPT_KEY_BYTES = 32;
/** Gói bí mật chỉ vài trăm byte; chặn đọc nhầm file lớn. */
export const SECRET_FILE_MAX_BYTES = 16 * 1024;

/** Khóa bảng điểm hợp lệ: base64url của đúng 32 byte. */
export function isValidTranscriptKey(key: string): boolean {
  try {
    return fromBase64Url(key.trim()).length === TRANSCRIPT_KEY_BYTES;
  } catch {
    return false;
  }
}

/**
 * Đọc “gói bí mật” (nội dung JSON dán vào, file JSON hoặc mã QR do Issuer Portal tạo) → SecretBundle đã chuẩn hóa.
 * Định dạng: {"version":1,"credentialNo":"…","salt":"0x…","transcriptKey":"…"} (transcriptKey có thể không có).
 * Ném lỗi tiếng Việt nếu sai định dạng; không kiểm tra được salt có đúng chứng chỉ hay không (cần CCCD gốc).
 */
export function parseSecretBundle(text: string): SecretBundle {
  const raw = text.replace(/^﻿/, "").trim();
  if (!raw) throw new Error("Chưa có nội dung gói bí mật.");
  if (/^https?:\/\//i.test(raw)) {
    throw new Error("Đây là link chia sẻ dành cho nhà tuyển dụng, không phải gói bí mật. Hãy dùng mã QR / file JSON trường giao.");
  }

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("Gói bí mật phải là nội dung JSON do Issuer Portal tạo (bắt đầu bằng dấu {).");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Gói bí mật phải là một đối tượng JSON.");
  }

  const { version, credentialNo, salt, transcriptKey } = data as Record<string, unknown>;
  if (version !== 1) throw new Error("Phiên bản gói bí mật không được hỗ trợ (cần version 1).");
  if (typeof credentialNo !== "string") throw new Error("Gói bí mật thiếu số hiệu chứng chỉ (credentialNo).");
  const no = normalizeCredentialNo(credentialNo);
  const noError = credentialNoError(no);
  if (noError) throw new Error(`Số hiệu trong gói bí mật không hợp lệ: ${noError.toLowerCase()}.`);
  if (typeof salt !== "string" || !isValidSalt(salt)) {
    throw new Error("Salt trong gói bí mật không hợp lệ (phải là 0x + 64 ký tự hex).");
  }

  const bundle: SecretBundle = { version: 1, credentialNo: no, salt: salt.trim() };
  if (transcriptKey !== undefined && transcriptKey !== null && transcriptKey !== "") {
    if (typeof transcriptKey !== "string" || !isValidTranscriptKey(transcriptKey)) {
      throw new Error("Khóa bảng điểm trong gói bí mật không hợp lệ (phải là 32 byte dạng base64url).");
    }
    bundle.transcriptKey = transcriptKey.trim();
  }
  return bundle;
}

/** Chứng chỉ trong ví khớp số hiệu của gói bí mật (null = gói của chứng chỉ khác / của ví khác). */
export function findCredentialForBundle<T extends Pick<Credential, "credentialNo">>(
  bundle: Pick<SecretBundle, "credentialNo">,
  credentials: readonly T[],
): T | null {
  return credentials.find((c) => normalizeCredentialNo(c.credentialNo) === bundle.credentialNo) ?? null;
}

// ── Lưu gói bí mật trên trình duyệt (localStorage) ─────────────────────────────

/** Phần dùng tới của window.localStorage — test truyền bản giả. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type SecretBundleMap = Record<string, SecretBundle>;

/** Tách theo mạng: số hiệu trên Hardhat local và trên Sepolia là hai chứng chỉ khác nhau. */
export function secretStorageKey(chainId: number): string {
  return `vericred-secrets-${chainId}`;
}

/** Gói bí mật đã lưu (bỏ qua mục hỏng). Không đọc được storage → {}. */
export function loadSecretBundles(storage: KeyValueStorage | null, chainId: number): SecretBundleMap {
  if (!storage) return {};
  let data: unknown;
  try {
    const raw = storage.getItem(secretStorageKey(chainId));
    if (!raw) return {};
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return {};

  const bundles: SecretBundleMap = {};
  for (const value of Object.values(data as Record<string, unknown>)) {
    try {
      const bundle = parseSecretBundle(JSON.stringify(value));
      bundles[bundle.credentialNo] = bundle;
    } catch {
      // mục hỏng (sửa tay / phiên bản cũ) → bỏ qua
    }
  }
  return bundles;
}

/** Ghi toàn bộ gói bí mật; false nếu trình duyệt chặn lưu (ẩn danh, hết dung lượng…). */
export function storeSecretBundles(storage: KeyValueStorage | null, chainId: number, bundles: SecretBundleMap): boolean {
  if (!storage) return false;
  try {
    if (Object.keys(bundles).length === 0) storage.removeItem(secretStorageKey(chainId));
    else storage.setItem(secretStorageKey(chainId), JSON.stringify(bundles));
    return true;
  } catch {
    return false;
  }
}

/** window.localStorage nếu dùng được (một số trình duyệt ném lỗi ngay khi truy cập khi bị chặn cookie). */
export function browserStorage(): KeyValueStorage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

// ── Hiển thị ─────────────────────────────────────────────────────────────────

export interface PortfolioSummary {
  total: number;
  valid: number;
  revoked: number;
  expired: number;
}

export function summarizePortfolio(rows: ReadonlyArray<{ status: CredentialStatus }>): PortfolioSummary {
  const count = (status: CredentialStatus) => rows.filter((r) => r.status === status).length;
  return {
    total: rows.length,
    valid: count(CredentialStatus.Valid),
    revoked: count(CredentialStatus.Revoked),
    expired: count(CredentialStatus.Expired),
  };
}

/** "2 chứng chỉ · 1 hợp lệ · 1 đã thu hồi" (bỏ nhóm bằng 0, trừ tổng). */
export function describeSummary(summary: PortfolioSummary): string {
  const parts = [`${summary.total} chứng chỉ`];
  if (summary.valid > 0) parts.push(`${summary.valid} hợp lệ`);
  if (summary.revoked > 0) parts.push(`${summary.revoked} đã thu hồi`);
  if (summary.expired > 0) parts.push(`${summary.expired} hết hạn`);
  return parts.join(" · ");
}

/** Cảnh báo trước khi chia sẻ chứng chỉ không còn hiệu lực (null = hợp lệ, không cần cảnh báo). */
export function shareWarning(status: CredentialStatus): string | null {
  switch (status) {
    case CredentialStatus.Revoked:
      return "Chứng chỉ này đã bị đơn vị cấp thu hồi — nhà tuyển dụng mở link sẽ thấy “ĐÃ THU HỒI” kèm lý do.";
    case CredentialStatus.Expired:
      return "Chứng chỉ này đã hết hạn — nhà tuyển dụng mở link sẽ thấy “HẾT HẠN”.";
    default:
      return null;
  }
}

/** Salt rút gọn để hiển thị trên màn hình (tránh lộ khi quay video / chia sẻ màn hình). */
export function maskSecret(value: string, visible = 6): string {
  return value.length <= visible * 2 ? value : `${value.slice(0, visible)}…${value.slice(-4)}`;
}
