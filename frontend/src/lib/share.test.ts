import { describe, expect, it } from "vitest";

import { SHARE_PATH, buildShareLink, parseShareLink, type SecretBundle } from "./share";

/* Link chia sẻ ứng viên → nhà tuyển dụng: phần công khai ở query, salt/khóa bảng điểm ở fragment (#). */

const ORIGIN = "https://vericred.example";
const NO = "UIT-2026-HTTT-000001";
const HOLDER = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const SALT = `0x${"ab".repeat(32)}`;
const KEY = "q9v6x1Y2-_Zr0aB3cD4eF5gH6iJ7kL8mN9oP0qR1sT2";

const BUNDLE: SecretBundle = { version: 1, credentialNo: NO, salt: SALT, transcriptKey: KEY };

describe("buildShareLink", () => {
  it("không kèm bí mật → chỉ có query công khai, không có dấu #", () => {
    const link = buildShareLink(ORIGIN, NO, HOLDER);
    expect(link).toBe(`${ORIGIN}${SHARE_PATH}?no=${NO}&holder=${HOLDER}`);
    expect(link).not.toContain("#");
  });

  it("kèm gói bí mật → salt và khóa nằm trong fragment, không nằm trong query", () => {
    const url = new URL(buildShareLink(ORIGIN, NO, HOLDER, BUNDLE));
    expect(url.search).not.toContain(SALT);
    expect(url.search).not.toContain(KEY);
    expect(url.hash).toBe(`#s=${SALT}&k=${KEY}`);
  });

  it("chỉ kèm salt hoặc chỉ kèm khóa theo lựa chọn của ứng viên", () => {
    expect(new URL(buildShareLink(ORIGIN, NO, HOLDER, { salt: SALT })).hash).toBe(`#s=${SALT}`);
    expect(new URL(buildShareLink(ORIGIN, NO, HOLDER, { transcriptKey: KEY })).hash).toBe(`#k=${KEY}`);
    expect(buildShareLink(ORIGIN, NO, HOLDER, { salt: null, transcriptKey: "  " })).not.toContain("#");
  });

  it("encode đúng số hiệu có khoảng trắng / ký tự đặc biệt / tiếng Việt", () => {
    const tricky = "ĐH CNTT/2026 #01&x=1";
    const params = parseShareLink(buildShareLink(ORIGIN, tricky, HOLDER, BUNDLE));
    expect(params.credentialNo).toBe(tricky);
    expect(params.holder).toBe(HOLDER);
    expect(params.salt).toBe(SALT);
  });

  it("bỏ trống ví → không có tham số holder; origin có / cuối vẫn đúng đường dẫn", () => {
    expect(buildShareLink(`${ORIGIN}/`, NO, "  ")).toBe(`${ORIGIN}${SHARE_PATH}?no=${NO}`);
  });

  it("origin không phải URL tuyệt đối → ném lỗi", () => {
    expect(() => buildShareLink("vericred.example", NO, HOLDER)).toThrow();
  });
});

describe("parseShareLink", () => {
  it("đọc lại đủ 4 tham số từ link do buildShareLink tạo", () => {
    expect(parseShareLink(buildShareLink(ORIGIN, NO, HOLDER, BUNDLE))).toEqual({
      credentialNo: NO,
      holder: HOLDER,
      salt: SALT,
      transcriptKey: KEY,
    });
  });

  it("thiếu tham số / tham số rỗng → null", () => {
    expect(parseShareLink(`${ORIGIN}${SHARE_PATH}`)).toEqual({
      credentialNo: null,
      holder: null,
      salt: null,
      transcriptKey: null,
    });
    expect(parseShareLink(`${ORIGIN}${SHARE_PATH}?no=%20%20&holder=#s=&k=`)).toEqual({
      credentialNo: null,
      holder: null,
      salt: null,
      transcriptKey: null,
    });
  });

  it("salt/khóa đặt nhầm trong query thì bị bỏ qua (chỉ đọc bí mật từ fragment)", () => {
    const params = parseShareLink(`${ORIGIN}${SHARE_PATH}?no=${NO}&s=${SALT}&k=${KEY}`);
    expect(params.credentialNo).toBe(NO);
    expect(params.salt).toBeNull();
    expect(params.transcriptKey).toBeNull();
  });

  it("bỏ khoảng trắng thừa quanh link (VD khi dán từ tin nhắn)", () => {
    expect(parseShareLink(`  ${ORIGIN}${SHARE_PATH}?no=${NO}\n`).credentialNo).toBe(NO);
  });

  it("không phải URL tuyệt đối → ném lỗi", () => {
    expect(() => parseShareLink(NO)).toThrow();
    expect(() => parseShareLink("")).toThrow();
  });
});
