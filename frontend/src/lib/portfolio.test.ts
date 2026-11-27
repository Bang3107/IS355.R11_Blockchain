import { describe, expect, it } from "vitest";

import { toBase64Url } from "./crypto";
import { secretBundleJson } from "./issuerPortal";
import {
  SECRET_FILE_MAX_BYTES,
  describeSummary,
  findCredentialForBundle,
  isValidTranscriptKey,
  loadSecretBundles,
  maskSecret,
  parseSecretBundle,
  secretStorageKey,
  shareWarning,
  storeSecretBundles,
  summarizePortfolio,
  type KeyValueStorage,
} from "./portfolio";
import type { SecretBundle } from "./share";
import { CredentialStatus } from "./types";

/* Logic thuần của User Portfolio: đọc gói bí mật, lưu trên trình duyệt, tóm tắt trạng thái. */

const NO = "UIT-2026-HTTT-000001";
const SALT = `0x${"11".repeat(32)}`;
const KEY = toBase64Url(new Uint8Array(32).fill(7));
const BUNDLE: SecretBundle = { version: 1, credentialNo: NO, salt: SALT, transcriptKey: KEY };
const CHAIN_ID = 11155111;

/** localStorage giả lập; `fail` = trình duyệt chặn ghi (ẩn danh / hết dung lượng). */
function memoryStorage(initial: Record<string, string> = {}, fail = false): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      if (fail) throw new Error("QuotaExceededError");
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

describe("isValidTranscriptKey", () => {
  it("chỉ nhận base64url của đúng 32 byte", () => {
    expect(isValidTranscriptKey(KEY)).toBe(true);
    expect(isValidTranscriptKey(toBase64Url(new Uint8Array(16)))).toBe(false);
    expect(isValidTranscriptKey("không phải base64")).toBe(false);
    expect(isValidTranscriptKey("")).toBe(false);
  });
});

describe("parseSecretBundle", () => {
  it("đọc đúng nội dung QR / file JSON do Issuer Portal tạo (secretBundleJson)", () => {
    expect(parseSecretBundle(secretBundleJson(BUNDLE))).toEqual(BUNDLE);
    expect(parseSecretBundle(secretBundleJson(BUNDLE, true))).toEqual(BUNDLE);
  });

  it("chuẩn hóa số hiệu như khi phát hành, bỏ BOM và khoảng trắng thừa", () => {
    const text = `﻿  {"version":1,"credentialNo":"  uit-2026-httt-000001 ","salt":" ${SALT} "}\n`;
    expect(parseSecretBundle(text)).toEqual({ version: 1, credentialNo: NO, salt: SALT });
  });

  it("không kèm bảng điểm → không có transcriptKey (null / rỗng cũng coi là không có)", () => {
    expect(parseSecretBundle(JSON.stringify({ version: 1, credentialNo: NO, salt: SALT })).transcriptKey).toBeUndefined();
    expect(parseSecretBundle(JSON.stringify({ version: 1, credentialNo: NO, salt: SALT, transcriptKey: null }))).not.toHaveProperty(
      "transcriptKey",
    );
    expect(parseSecretBundle(JSON.stringify({ version: 1, credentialNo: NO, salt: SALT, transcriptKey: "" }))).not.toHaveProperty(
      "transcriptKey",
    );
  });

  it("bỏ trường lạ — chỉ giữ đúng 4 trường của gói", () => {
    const parsed = parseSecretBundle(JSON.stringify({ ...BUNDLE, cccd: "079205001234" }));
    expect(parsed).toEqual(BUNDLE);
    expect(parsed).not.toHaveProperty("cccd");
  });

  it("báo lỗi dễ hiểu khi dán nhầm nội dung", () => {
    expect(() => parseSecretBundle("   ")).toThrow("Chưa có nội dung");
    expect(() => parseSecretBundle("https://vericred.example/verify?no=A")).toThrow("link chia sẻ");
    expect(() => parseSecretBundle(NO)).toThrow("JSON");
    expect(() => parseSecretBundle("[1,2]")).toThrow("đối tượng JSON");
    expect(() => parseSecretBundle("null")).toThrow("đối tượng JSON");
  });

  it("báo lỗi khi thiếu / sai từng trường", () => {
    const bad = (patch: Record<string, unknown>) => () => parseSecretBundle(JSON.stringify({ ...BUNDLE, ...patch }));
    expect(bad({ version: 2 })).toThrow("Phiên bản");
    expect(bad({ credentialNo: 123 })).toThrow("thiếu số hiệu");
    expect(bad({ credentialNo: "   " })).toThrow("Số hiệu trong gói");
    expect(bad({ credentialNo: "A".repeat(65) })).toThrow("tối đa 64");
    expect(bad({ salt: "0x1234" })).toThrow("Salt");
    expect(bad({ salt: undefined })).toThrow("Salt");
    expect(bad({ transcriptKey: "abc" })).toThrow("Khóa bảng điểm");
    expect(bad({ transcriptKey: 42 })).toThrow("Khóa bảng điểm");
  });
});

describe("findCredentialForBundle", () => {
  const credentials = [{ credentialNo: "UIT-2026-CC-000002" }, { credentialNo: NO }];

  it("tìm đúng chứng chỉ theo số hiệu", () => {
    expect(findCredentialForBundle(BUNDLE, credentials)).toBe(credentials[1]);
  });

  it("gói của chứng chỉ khác (hoặc ví khác) → null", () => {
    expect(findCredentialForBundle({ credentialNo: "ABC-2026-KN-000001" }, credentials)).toBeNull();
    expect(findCredentialForBundle(BUNDLE, [])).toBeNull();
  });
});

describe("loadSecretBundles / storeSecretBundles", () => {
  it("ghi rồi đọc lại theo từng mạng", () => {
    const storage = memoryStorage();
    expect(storeSecretBundles(storage, CHAIN_ID, { [NO]: BUNDLE })).toBe(true);
    expect(loadSecretBundles(storage, CHAIN_ID)).toEqual({ [NO]: BUNDLE });
    expect(loadSecretBundles(storage, 31337)).toEqual({});
    expect(storage.data.has(secretStorageKey(CHAIN_ID))).toBe(true);
  });

  it("xóa gói cuối cùng → xóa luôn khóa trong storage", () => {
    const storage = memoryStorage({ [secretStorageKey(CHAIN_ID)]: JSON.stringify({ [NO]: BUNDLE }) });
    expect(storeSecretBundles(storage, CHAIN_ID, {})).toBe(true);
    expect(storage.data.size).toBe(0);
  });

  it("bỏ qua mục hỏng, giữ mục hợp lệ; dữ liệu không phải JSON → {}", () => {
    const storage = memoryStorage({
      [secretStorageKey(CHAIN_ID)]: JSON.stringify({ [NO]: BUNDLE, X: { version: 1, credentialNo: "X", salt: "0x1" } }),
    });
    expect(loadSecretBundles(storage, CHAIN_ID)).toEqual({ [NO]: BUNDLE });
    expect(loadSecretBundles(memoryStorage({ [secretStorageKey(CHAIN_ID)]: "{hỏng" }), CHAIN_ID)).toEqual({});
    expect(loadSecretBundles(memoryStorage({ [secretStorageKey(CHAIN_ID)]: "[]" }), CHAIN_ID)).toEqual({});
  });

  it("trình duyệt chặn lưu / không có storage → false, không ném lỗi", () => {
    expect(storeSecretBundles(memoryStorage({}, true), CHAIN_ID, { [NO]: BUNDLE })).toBe(false);
    expect(storeSecretBundles(null, CHAIN_ID, { [NO]: BUNDLE })).toBe(false);
    expect(loadSecretBundles(null, CHAIN_ID)).toEqual({});
  });
});

describe("tóm tắt & cảnh báo", () => {
  it("đếm theo trạng thái và mô tả ngắn gọn", () => {
    const summary = summarizePortfolio([
      { status: CredentialStatus.Valid },
      { status: CredentialStatus.Revoked },
      { status: CredentialStatus.Valid },
    ]);
    expect(summary).toEqual({ total: 3, valid: 2, revoked: 1, expired: 0 });
    expect(describeSummary(summary)).toBe("3 chứng chỉ · 2 hợp lệ · 1 đã thu hồi");
    expect(describeSummary(summarizePortfolio([]))).toBe("0 chứng chỉ");
  });

  it("chỉ cảnh báo khi chia sẻ chứng chỉ đã thu hồi / hết hạn", () => {
    expect(shareWarning(CredentialStatus.Valid)).toBeNull();
    expect(shareWarning(CredentialStatus.Revoked)).toContain("ĐÃ THU HỒI");
    expect(shareWarning(CredentialStatus.Expired)).toContain("HẾT HẠN");
  });

  it("rút gọn salt khi hiển thị", () => {
    expect(maskSecret(SALT)).toBe("0x1111…1111");
    expect(maskSecret("0xabc")).toBe("0xabc");
  });

  it("giới hạn kích thước file gói bí mật đủ rộng cho nội dung thật", () => {
    expect(secretBundleJson(BUNDLE, true).length).toBeLessThan(SECRET_FILE_MAX_BYTES);
  });
});
