import { describe, expect, it } from "vitest";

import { formatGpa, hashPersonalField, normalizeCitizenId, sha256File } from "./crypto";

/*
 * Đặc tả cho crypto.ts — đang để .skip vì hàm chưa hiện thực.
 * TODO(bao): hiện thực crypto.ts rồi bỏ ".skip" và chạy `npm test` cho tới khi xanh.
 * Test vector trùng với blockchain/test/CredentialRegistry.ts và backend (Web3.py).
 */
const SALT = "0x" + "11".repeat(32);

describe.skip("crypto.ts", () => {
  it("normalizeCitizenId bỏ khoảng trắng và kiểm tra đủ 12 chữ số", () => {
    expect(normalizeCitizenId(" 079 205 001 234 ")).toBe("079205001234");
    expect(() => normalizeCitizenId("12345")).toThrow();
  });

  it("formatGpa: 2 chữ số thập phân + thang điểm", () => {
    expect(formatGpa(3.45, 4)).toBe("3.45/4");
    expect(formatGpa(8.5, 10)).toBe("8.50/10");
  });

  it("hashPersonalField khớp test vector của smart contract", () => {
    expect(hashPersonalField(SALT, "CCCD", "079205001234")).toBe(
      "0x30c29bcb0d91e2372197bc596ba1cb94df6fca8ff39c173ae78d6ff11ab3c789",
    );
    expect(hashPersonalField(SALT, "GPA", "3.45/4")).toBe(
      "0x0665cc1dad35a95eb18f81e7bff1af02e032e183a95826755fb85fc5de3d42b9",
    );
  });

  it("sha256File khớp test vector", async () => {
    const file = new Blob(["VeriCred sample diploma"]);
    expect(await sha256File(file)).toBe("0x92d6ad396927fe134d7966dd547271b03a2daaca5c3cfb6415567876e9f66d35");
  });

  it.todo("encryptFile → decryptFile trả lại đúng nội dung gốc; sai khóa thì báo lỗi");
});
