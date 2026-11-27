import { describe, expect, it } from "vitest";

import { buildShareLink, type ShareParams } from "./share";
import { CredentialStatus, CredentialType, IssuerType, type Credential, type Issuer } from "./types";
import {
  cameraErrorMessage,
  classifyScannedText,
  describeVerification,
  issuerWarning,
  linkContextFor,
  readShareParams,
} from "./verifier";

const HOLDER = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

/** parseShareLink giả lập — test logic của Verifier tách khỏi hiện thực trong lib/share.ts */
function fakeParser(result: Partial<ShareParams>) {
  return () => ({ credentialNo: null, holder: null, salt: null, transcriptKey: null, ...result });
}

/** parseShareLink ném lỗi (link hỏng) */
function brokenParser(): never {
  throw new Error("Link hỏng");
}

function credential(overrides: Partial<Credential> = {}): Credential {
  return {
    id: 1n,
    credentialNo: "UIT-2026-HTTT-000001",
    title: "Cử nhân Hệ thống Thông tin",
    credentialType: CredentialType.Degree,
    issuer: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
    holder: HOLDER,
    issuedAt: 1_795_000_000,
    expiresAt: 0,
    revokedAt: 0,
    revoked: false,
    citizenIdHash: `0x${"11".repeat(32)}`,
    gpaHash: `0x${"22".repeat(32)}`,
    documentHash: `0x${"33".repeat(32)}`,
    documentCID: "bafy-doc",
    transcriptCID: "",
    metadataCID: "bafy-meta",
    revocationReason: "",
    ...overrides,
  };
}

function issuer(overrides: Partial<Issuer> = {}): Issuer {
  return {
    account: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
    name: "Trường ĐH Công nghệ Thông tin",
    issuerType: IssuerType.Education,
    website: "https://www.uit.edu.vn",
    active: true,
    registeredAt: 1_790_000_000,
    ...overrides,
  };
}

describe("readShareParams", () => {
  it("chuẩn hóa số hiệu đọc từ link", () => {
    const params = readShareParams("https://x/verify", fakeParser({ credentialNo: " uit-2026-httt-000001 ", holder: HOLDER }));
    expect(params).toEqual({ credentialNo: "UIT-2026-HTTT-000001", holder: HOLDER, salt: null, transcriptKey: null });
  });

  it("parseShareLink ném lỗi (link hỏng) → null (Verifier vẫn nhập tay được)", () => {
    expect(readShareParams("https://x/verify?no=A", brokenParser)).toBeNull();
  });

  it("số hiệu rỗng → credentialNo null", () => {
    expect(readShareParams("https://x/verify", fakeParser({ credentialNo: "   " }))?.credentialNo).toBeNull();
  });
});

describe("classifyScannedText", () => {
  it("số hiệu trần → chuẩn hóa", () => {
    expect(classifyScannedText("  uit-2026-httt-000001\n")).toEqual({
      kind: "credentialNo",
      credentialNo: "UIT-2026-HTTT-000001",
    });
  });

  it("link chia sẻ → lấy đủ số hiệu, ví, salt, khóa", () => {
    const parse = fakeParser({ credentialNo: "uit-2026-httt-000001", holder: HOLDER, salt: "0xabc", transcriptKey: "k" });
    expect(classifyScannedText("https://vericred.app/verify?no=uit-2026-httt-000001", parse)).toEqual({
      kind: "link",
      params: { credentialNo: "UIT-2026-HTTT-000001", holder: HOLDER, salt: "0xabc", transcriptKey: "k" },
    });
  });

  it("link không có số hiệu / chưa đọc được → báo lỗi, không coi cả URL là số hiệu", () => {
    expect(classifyScannedText("https://example.com/abc", fakeParser({})).kind).toBe("invalid");
    expect(classifyScannedText("https://vericred.app/verify?no=A", brokenParser).kind).toBe("invalid");
  });

  it("gói bí mật JSON / nội dung trống / quá dài → báo lỗi", () => {
    expect(classifyScannedText('{"version":1,"credentialNo":"A","salt":"0x1"}').kind).toBe("invalid");
    expect(classifyScannedText("   ").kind).toBe("invalid");
    expect(classifyScannedText("A".repeat(65)).kind).toBe("invalid");
  });
});

describe("link thật do Portfolio tạo (lib/share.ts)", () => {
  const SALT = `0x${"ab".repeat(32)}`;
  const link = buildShareLink("https://vericred.example", "UIT-2026-HTTT-000001", HOLDER, { salt: SALT, transcriptKey: "k" });

  it("Verifier mở từ link → tự điền số hiệu, ví, salt, khóa", () => {
    expect(readShareParams(link)).toEqual({
      credentialNo: "UIT-2026-HTTT-000001",
      holder: HOLDER,
      salt: SALT,
      transcriptKey: "k",
    });
  });

  it("quét QR chứa link → xác thực đúng chứng chỉ, bí mật chỉ áp dụng cho số hiệu đó", () => {
    const target = classifyScannedText(link);
    expect(target.kind).toBe("link");
    if (target.kind !== "link") return;
    expect(linkContextFor("UIT-2026-HTTT-000001", target.params)).toEqual({ holder: HOLDER, salt: SALT, transcriptKey: "k" });
    expect(linkContextFor("UIT-2026-HTTT-000002", target.params).salt).toBeNull();
  });

  it("mở thẳng trang Verifier không có tham số → không tự xác thực", () => {
    expect(readShareParams("https://vericred.example/verify")?.credentialNo).toBeNull();
  });
});

describe("linkContextFor", () => {
  const params: ShareParams = { credentialNo: "UIT-2026-HTTT-000001", holder: HOLDER, salt: "0xabc", transcriptKey: "k" };

  it("đúng số hiệu trong link → dùng ví, salt, khóa", () => {
    expect(linkContextFor("uit-2026-httt-000001", params)).toEqual({ holder: HOLDER, salt: "0xabc", transcriptKey: "k" });
  });

  it("số hiệu khác / không có link → không dùng bí mật của link", () => {
    expect(linkContextFor("UIT-2026-HTTT-000002", params)).toEqual({ holder: null, salt: null, transcriptKey: null });
    expect(linkContextFor("UIT-2026-HTTT-000001", null)).toEqual({ holder: null, salt: null, transcriptKey: null });
  });
});

describe("describeVerification", () => {
  it("Hợp lệ (vô thời hạn / có hạn)", () => {
    const valid = describeVerification({ isValid: true, status: CredentialStatus.Valid, credential: credential() }, "X");
    expect(valid.tone).toBe("ok");
    expect(valid.title).toBe("HỢP LỆ");
    expect(valid.lines.join(" ")).toContain("không có thời hạn");

    const dated = describeVerification(
      { isValid: true, status: CredentialStatus.Valid, credential: credential({ expiresAt: 1_893_456_000 }) },
      "X",
    );
    expect(dated.lines.join(" ")).toContain("01/01/2030");
  });

  it("Đã thu hồi → kèm lý do và thời điểm", () => {
    const v = describeVerification(
      {
        isValid: false,
        status: CredentialStatus.Revoked,
        credential: credential({ revoked: true, revokedAt: 1_893_456_000, revocationReason: "Sai thông tin ngành học" }),
      },
      "X",
    );
    expect(v.tone).toBe("error");
    expect(v.title).toBe("ĐÃ THU HỒI");
    expect(v.lines[0]).toBe("Lý do: Sai thông tin ngành học");
    expect(v.lines[1]).toContain("01/01/2030");
  });

  it("Hết hạn", () => {
    const v = describeVerification(
      { isValid: false, status: CredentialStatus.Expired, credential: credential({ expiresAt: 1_893_456_000 }) },
      "X",
    );
    expect(v.tone).toBe("warn");
    expect(v.title).toBe("HẾT HẠN");
    expect(v.lines[0]).toContain("01/01/2030");
  });

  it("Không tồn tại → nhắc số hiệu đã tra", () => {
    const v = describeVerification({ isValid: false, status: CredentialStatus.NotFound, credential: null }, "FAKE-001");
    expect(v.tone).toBe("error");
    expect(v.title).toBe("KHÔNG TỒN TẠI");
    expect(v.lines[0]).toContain("FAKE-001");
  });
});

describe("issuerWarning", () => {
  it("đơn vị đang được định danh → không cảnh báo", () => {
    expect(issuerWarning(issuer(), true)).toBeNull();
  });

  it("đơn vị đã bị gỡ quyền → cảnh báo kèm tên", () => {
    expect(issuerWarning(issuer({ active: false }), false)).toContain("Trường ĐH Công nghệ Thông tin");
  });

  it("ví chưa từng đăng ký", () => {
    expect(issuerWarning(issuer({ registeredAt: 0, name: "" }), false)).toContain("chưa từng được định danh");
  });
});

describe("cameraErrorMessage", () => {
  it("phân loại lỗi camera thường gặp", () => {
    expect(cameraErrorMessage({ name: "NotAllowedError", message: "Permission denied" })).toContain("chặn quyền");
    expect(cameraErrorMessage("NotFoundError: Requested device not found")).toContain("Không tìm thấy camera");
    expect(cameraErrorMessage({ name: "NotReadableError" })).toContain("ứng dụng khác");
    expect(cameraErrorMessage(new Error("lạ"))).toContain("Không bật được camera");
  });

  it("không phải HTTPS → hướng dẫn rõ", () => {
    expect(cameraErrorMessage(new Error("x"), false)).toContain("HTTPS");
  });
});
