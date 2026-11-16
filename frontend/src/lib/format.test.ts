import { describe, expect, it } from "vitest";

import {
  CREDENTIAL_NO_MAX_LENGTH,
  credentialNoError,
  formatDate,
  formatDateTime,
  normalizeCredentialNo,
  normalizeWebsite,
  safeHttpUrl,
} from "./format";

describe("normalizeCredentialNo", () => {
  it("bỏ khoảng trắng thừa và viết hoa", () => {
    expect(normalizeCredentialNo("  uit-2026-httt-000001 ")).toBe("UIT-2026-HTTT-000001");
    expect(normalizeCredentialNo("UIT   2026\t001")).toBe("UIT 2026 001");
  });

  it("đã chuẩn hóa rồi thì giữ nguyên (khớp số hiệu trong seed script)", () => {
    expect(normalizeCredentialNo("UIT-2026-HTTT-000001")).toBe("UIT-2026-HTTT-000001");
    expect(normalizeCredentialNo("ABC-2026-WE-000001")).toBe("ABC-2026-WE-000001");
  });

  it("chữ có dấu dạng tổ hợp (NFD) và dựng sẵn (NFC) ra cùng một chuỗi", () => {
    const nfd = "đhqg-ĐẠI".normalize("NFD");
    expect(normalizeCredentialNo(nfd)).toBe(normalizeCredentialNo("đhqg-ĐẠI".normalize("NFC")));
    expect(normalizeCredentialNo(nfd)).toBe("ĐHQG-ĐẠI".normalize("NFC"));
  });

  it("credentialNoError: trống / quá dài", () => {
    expect(credentialNoError("")).toMatch(/Nhập số hiệu/);
    expect(credentialNoError("A".repeat(CREDENTIAL_NO_MAX_LENGTH + 1))).toMatch(/tối đa/);
    expect(credentialNoError("UIT-2026-HTTT-000001")).toBeNull();
  });
});

describe("formatDate / formatDateTime", () => {
  // 17:30 UTC ngày 16/11 = 00:30 ngày 17/11 giờ Việt Nam
  const ts = Date.UTC(2026, 10, 16, 17, 30) / 1000;

  it("hiển thị theo giờ Việt Nam (UTC+7)", () => {
    expect(formatDate(ts)).toBe("17/11/2026");
    expect(formatDateTime(ts)).toBe("17/11/2026 00:30");
    expect(formatDate(BigInt(ts))).toBe("17/11/2026");
  });

  it("0 (chưa có / vô thời hạn) → —", () => {
    expect(formatDate(0)).toBe("—");
    expect(formatDateTime(0n)).toBe("—");
  });
});

describe("normalizeWebsite / safeHttpUrl", () => {
  it("thêm https:// khi thiếu, trống thì để trống", () => {
    expect(normalizeWebsite(" www.uit.edu.vn ")).toBe("https://www.uit.edu.vn");
    expect(normalizeWebsite("https://abc.example")).toBe("https://abc.example");
    expect(normalizeWebsite("")).toBe("");
  });

  it("từ chối website không hợp lệ hoặc scheme lạ", () => {
    expect(() => normalizeWebsite("abc")).toThrow(/Website không hợp lệ/);
    expect(() => normalizeWebsite("javascript:alert(1)")).toThrow(/Website không hợp lệ/);
    expect(() => normalizeWebsite("ftp://files.uit.edu.vn")).toThrow(/Website không hợp lệ/);
  });

  it("safeHttpUrl chỉ nhận http/https (an toàn để gắn dữ liệu on-chain vào href)", () => {
    expect(safeHttpUrl("https://www.uit.edu.vn")?.host).toBe("www.uit.edu.vn");
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("data:text/html,<script>")).toBeNull();
    expect(safeHttpUrl("")).toBeNull();
  });
});
