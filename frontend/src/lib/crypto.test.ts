import { describe, expect, it } from "vitest";

import {
  checkFileIntegrity,
  checkPersonalData,
  decryptFile,
  encryptFile,
  formatGpa,
  fromBase64Url,
  generateSalt,
  hashPersonalField,
  isValidSalt,
  matchesPersonalHash,
  normalizeCitizenId,
  parseGpaInput,
  sha256File,
  toBase64Url,
} from "./crypto";

/*
 * Đặc tả cho crypto.ts — test vector trùng với blockchain/test/CredentialRegistry.ts và backend (Web3.py).
 */
const SALT = "0x" + "11".repeat(32);
const CCCD_HASH = "0x30c29bcb0d91e2372197bc596ba1cb94df6fca8ff39c173ae78d6ff11ab3c789";
const GPA_HASH = "0x0665cc1dad35a95eb18f81e7bff1af02e032e183a95826755fb85fc5de3d42b9";
const DIPLOMA_SHA256 = "0x92d6ad396927fe134d7966dd547271b03a2daaca5c3cfb6415567876e9f66d35";

describe("crypto.ts", () => {
  it("normalizeCitizenId bỏ khoảng trắng và kiểm tra đủ 12 chữ số", () => {
    expect(normalizeCitizenId(" 079 205 001 234 ")).toBe("079205001234");
    expect(() => normalizeCitizenId("12345")).toThrow();
    expect(() => normalizeCitizenId("07920500123a")).toThrow();
    expect(() => normalizeCitizenId("0792050012345")).toThrow();
  });

  it("formatGpa: 2 chữ số thập phân + thang điểm", () => {
    expect(formatGpa(3.45, 4)).toBe("3.45/4");
    expect(formatGpa(8.5, 10)).toBe("8.50/10");
    expect(formatGpa(4, 4)).toBe("4.00/4");
    expect(() => formatGpa(4.2, 4)).toThrow();
    expect(() => formatGpa(Number.NaN, 10)).toThrow();
  });

  it("generateSalt sinh 32 byte hex, mỗi lần khác nhau", () => {
    const a = generateSalt();
    expect(a).toMatch(/^0x[0-9a-f]{64}$/);
    expect(generateSalt()).not.toBe(a);
  });

  it("hashPersonalField khớp test vector của smart contract", () => {
    expect(hashPersonalField(SALT, "CCCD", "079205001234")).toBe(CCCD_HASH);
    expect(hashPersonalField(SALT, "GPA", "3.45/4")).toBe(GPA_HASH);
    expect(() => hashPersonalField("0x1234", "CCCD", "079205001234")).toThrow();
  });

  it("matchesPersonalHash chuẩn hóa CCCD và đối chiếu với hash on-chain", () => {
    expect(matchesPersonalHash(SALT, "CCCD", "079 205 001 234", CCCD_HASH.toUpperCase().replace("0X", "0x"))).toBe(true);
    expect(matchesPersonalHash(SALT, "CCCD", "079205001235", CCCD_HASH)).toBe(false);
    expect(matchesPersonalHash(SALT, "GPA", formatGpa(3.45, 4), GPA_HASH)).toBe(true);
    expect(matchesPersonalHash(SALT, "GPA", "3.46/4", GPA_HASH)).toBe(false);
  });

  it("sha256File khớp test vector", async () => {
    const file = new Blob(["VeriCred sample diploma"]);
    expect(await sha256File(file)).toBe(DIPLOMA_SHA256);
  });

  it("checkFileIntegrity phát hiện file bị sửa dù chỉ 1 byte", async () => {
    const original = new TextEncoder().encode("VeriCred sample diploma");
    const tampered = original.slice();
    tampered[0] ^= 0x01;

    expect((await checkFileIntegrity(new Blob([original]), DIPLOMA_SHA256)).match).toBe(true);
    const bad = await checkFileIntegrity(new Blob([tampered]), DIPLOMA_SHA256);
    expect(bad.match).toBe(false);
    expect(bad.actual).not.toBe(DIPLOMA_SHA256);
  });

  it("base64url mã hóa/giải mã 2 chiều, không padding", () => {
    const bytes = Uint8Array.from([0, 1, 2, 250, 251, 252, 253, 254, 255, 62, 63, 64]);
    const text = toBase64Url(bytes);
    expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(fromBase64Url(text)).toEqual(bytes);
    expect(toBase64Url(Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]))).toBe("AAECAwQFBgcICQoL");
    expect(() => fromBase64Url("không hợp lệ!")).toThrow();
  });

  it("encryptFile → decryptFile trả lại đúng nội dung gốc; sai khóa thì báo lỗi", async () => {
    const plain = new TextEncoder().encode("Bảng điểm: Blockchain 9.5, CSDL 8.0");
    const enc = await encryptFile(new Blob([plain], { type: "application/pdf" }));

    expect(enc.ivB64).toMatch(/^[A-Za-z0-9_-]{16}$/); // khớp pattern iv trong lược đồ metadata
    expect(fromBase64Url(enc.keyB64)).toHaveLength(32);
    expect(enc.blob.type).toBe("application/octet-stream");
    expect(enc.blob.size).toBe(plain.length + 16); // + auth tag GCM
    expect(new Uint8Array(await enc.blob.arrayBuffer())).not.toEqual(plain);

    const dec = await decryptFile(enc.blob, enc.keyB64, enc.ivB64, "application/pdf");
    expect(dec.type).toBe("application/pdf");
    expect(new Uint8Array(await dec.arrayBuffer())).toEqual(plain);

    const other = await encryptFile(new Blob(["x"]));
    await expect(decryptFile(enc.blob, other.keyB64, enc.ivB64, "application/pdf")).rejects.toThrow(
      "Khóa giải mã không đúng",
    );
    await expect(decryptFile(enc.blob, "abc", enc.ivB64, "application/pdf")).rejects.toThrow("không hợp lệ");
  });

  it("decryptFile phát hiện ciphertext bị sửa", async () => {
    const enc = await encryptFile(new Blob(["bảng điểm gốc"]));
    const bytes = new Uint8Array(await enc.blob.arrayBuffer());
    bytes[0] ^= 0xff;

    await expect(decryptFile(new Blob([bytes]), enc.keyB64, enc.ivB64, "application/pdf")).rejects.toThrow(
      "đã bị thay đổi",
    );
  });
});

describe("checkPersonalData (Verifier đối chiếu CCCD/GPA)", () => {
  const ON_CHAIN = { citizenIdHash: CCCD_HASH, gpaHash: GPA_HASH };
  const NO_GPA = { citizenIdHash: CCCD_HASH, gpaHash: "0x" + "0".repeat(64) };

  it("khớp khi CCCD (có khoảng trắng) và GPA đúng", () => {
    expect(checkPersonalData(SALT, ON_CHAIN, { citizenId: "079 205 001 234", gpa: { value: 3.45, scale: 4 } })).toEqual({
      cccd: "match",
      gpa: "match",
    });
  });

  it("không khớp khi khai sai CCCD, GPA hoặc sai thang điểm", () => {
    expect(checkPersonalData(SALT, ON_CHAIN, { citizenId: "079205001235", gpa: { value: 3.5, scale: 4 } })).toEqual({
      cccd: "mismatch",
      gpa: "mismatch",
    });
    expect(checkPersonalData(SALT, ON_CHAIN, { gpa: { value: 3.45, scale: 10 } }).gpa).toBe("mismatch");
  });

  it("salt khác (link của chứng chỉ khác) → không khớp", () => {
    const otherSalt = "0x" + "22".repeat(32);
    expect(checkPersonalData(otherSalt, ON_CHAIN, { citizenId: "079205001234" }).cccd).toBe("mismatch");
  });

  it("bỏ trống trường nào thì trường đó null; chứng chỉ không lưu GPA → not-applicable", () => {
    expect(checkPersonalData(SALT, ON_CHAIN, { citizenId: "079205001234" })).toEqual({ cccd: "match", gpa: null });
    expect(checkPersonalData(SALT, NO_GPA, { gpa: { value: 3.45, scale: 4 } }).gpa).toBe("not-applicable");
  });

  it("salt / CCCD sai định dạng → báo lỗi", () => {
    expect(() => checkPersonalData("0x1234", ON_CHAIN, { citizenId: "079205001234" })).toThrow("Salt không hợp lệ");
    expect(() => checkPersonalData(SALT, ON_CHAIN, { citizenId: "12345" })).toThrow("12 chữ số");
    expect(isValidSalt(` ${SALT} `)).toBe(true);
  });

  it("parseGpaInput nhận dấu phẩy và dạng có thang điểm", () => {
    expect(parseGpaInput("3,45")).toBe(3.45);
    expect(parseGpaInput(" 8.5/10 ")).toBe(8.5);
    expect(parseGpaInput("abc")).toBeNull();
    expect(parseGpaInput("")).toBeNull();
  });
});
