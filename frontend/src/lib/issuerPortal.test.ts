import { Interface, ZeroAddress, ZeroHash, id, type InterfaceAbi } from "ethers";
import { describe, expect, it } from "vitest";

import registryAbi from "../contracts/abi/CredentialRegistry.json";
import {
  MAX_UPLOAD_MB,
  REASON_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  acceptsTranscript,
  credentialIdFromReceipt,
  emptyDraft,
  parseGpa,
  revocationReasonError,
  secretBundleFileName,
  secretBundleJson,
  toIssuanceForm,
  todayInVietnam,
  validateDraft,
  verifierUrl,
  type IssueDraft,
} from "./issuerPortal";
import { CredentialType, IssuerType, type Issuer } from "./types";

/* Logic thuần của Issuer Portal: kiểm tra form, chuyển sang IssuanceForm, đọc credentialId từ event. */

const TODAY = "2026-11-21";
const HOLDER = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
const ORIGIN = "http://localhost:5173";

const UIT: Issuer = {
  account: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
  name: "Trường ĐH Công nghệ Thông tin - ĐHQG-HCM",
  issuerType: IssuerType.Education,
  website: "https://www.uit.edu.vn",
  active: true,
  registeredAt: 1_763_000_000,
};

const COMPANY: Issuer = {
  ...UIT,
  account: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
  name: "Công ty Cổ phần Phần mềm ABC",
  issuerType: IssuerType.Enterprise,
  website: "",
};

const PDF = new File(["%PDF-1.7 VeriCred sample diploma"], "bang.pdf", { type: "application/pdf" });
const PNG = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "xac-nhan.png", { type: "image/png" });
const TRANSCRIPT = new File(["%PDF-1.7 Bảng điểm"], "bang-diem.pdf", { type: "application/pdf" });

function degreeDraft(overrides: Partial<IssueDraft> = {}): IssueDraft {
  return {
    ...emptyDraft(UIT, TODAY),
    holderAddress: HOLDER.toLowerCase(),
    holderName: " Nguyễn Văn A ",
    citizenId: "079 205 001 234",
    title: "Bằng Kỹ sư Hệ thống thông tin",
    credentialNo: " uit-2026-httt-000123 ",
    issueDate: "2026-06-30",
    major: "Hệ thống thông tin",
    degreeLevel: "Kỹ sư",
    graduationYear: "2026",
    gpa: "3,45",
    documentFile: PDF,
    transcriptFile: TRANSCRIPT,
    ...overrides,
  };
}

function workDraft(overrides: Partial<IssueDraft> = {}): IssueDraft {
  return {
    ...emptyDraft(COMPANY, TODAY),
    credentialType: CredentialType.WorkExperience,
    holderAddress: HOLDER,
    holderName: "Trần Thị B",
    citizenId: "079205001235",
    title: "Xác nhận kinh nghiệm làm việc",
    credentialNo: "ABC-HR-2026-0007",
    issueDate: "2026-11-01",
    position: "Kỹ sư phần mềm",
    startDate: "2024-07-01",
    endDate: "2026-10-31",
    documentFile: PNG,
    ...overrides,
  };
}

const education = { issuerType: IssuerType.Education, today: TODAY };
const enterprise = { issuerType: IssuerType.Enterprise, today: TODAY };

function fileOfSize(size: number, type = "application/pdf"): File {
  const file = new File(["%PDF-"], "lon.pdf", { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

describe("todayInVietnam", () => {
  it("tính ngày theo giờ Việt Nam (UTC+7)", () => {
    expect(todayInVietnam(new Date("2026-11-21T16:59:59Z"))).toBe("2026-11-21");
    expect(todayInVietnam(new Date("2026-11-21T17:30:00Z"))).toBe("2026-11-22");
  });
});

describe("emptyDraft", () => {
  it("trường học: chọn sẵn Bằng tốt nghiệp, tên trường = tên đơn vị, ngày cấp hôm nay", () => {
    const draft = emptyDraft(UIT, TODAY);
    expect(draft.credentialType).toBe(CredentialType.Degree);
    expect(draft.institution).toBe(UIT.name);
    expect(draft.issueDate).toBe(TODAY);
    expect(draft.graduationYear).toBe("2026");
  });

  it("doanh nghiệp: chọn sẵn Chứng chỉ, không điền tên trường", () => {
    const draft = emptyDraft(COMPANY, TODAY);
    expect(draft.credentialType).toBe(CredentialType.Certificate);
    expect(draft.institution).toBe("");
  });
});

describe("parseGpa", () => {
  it("nhận cả dấu phẩy và dấu chấm thập phân", () => {
    expect(parseGpa("3,45")).toBe(3.45);
    expect(parseGpa(" 8.5 ")).toBe(8.5);
    expect(parseGpa("4")).toBe(4);
  });

  it("trống → null, không phải số → NaN", () => {
    expect(parseGpa("  ")).toBeNull();
    expect(parseGpa("3.4.5")).toBeNaN();
    expect(parseGpa("-1")).toBeNaN();
    expect(parseGpa("abc")).toBeNaN();
  });
});

describe("validateDraft", () => {
  it("form bằng tốt nghiệp và xác nhận kinh nghiệm hợp lệ → không có lỗi", () => {
    expect(validateDraft(degreeDraft(), education)).toEqual({});
    expect(validateDraft(workDraft(), enterprise)).toEqual({});
    expect(validateDraft(workDraft({ endDate: "", department: "Phòng R&D" }), enterprise)).toEqual({});
  });

  it("kiểm tra ví người nhận", () => {
    expect(validateDraft(degreeDraft({ holderAddress: "" }), education).holderAddress).toMatch(/Nhập địa chỉ ví/);
    expect(validateDraft(degreeDraft({ holderAddress: "0x1234" }), education).holderAddress).toMatch(/không hợp lệ/);
    expect(validateDraft(degreeDraft({ holderAddress: ZeroAddress }), education).holderAddress).toMatch(/0x000…000/);
    // Chữ hoa sai checksum EIP-55
    const badChecksum = "0x90f79BF6EB2c4f870365E785982E1f101E93b906";
    expect(validateDraft(degreeDraft({ holderAddress: badChecksum }), education).holderAddress).toMatch(/checksum/);
  });

  it("CCCD phải đủ 12 chữ số", () => {
    expect(validateDraft(degreeDraft({ citizenId: "07920500" }), education).citizenId).toBe("Số CCCD phải gồm đúng 12 chữ số");
  });

  it("chặn loại chứng chỉ mà đơn vị không được cấp (khớp _isTypeAllowed của hợp đồng)", () => {
    const errors = validateDraft(degreeDraft({ credentialType: CredentialType.WorkExperience, position: "Dev", startDate: "2025-01-01" }), education);
    expect(errors.credentialType).toMatch(/không được cấp/);
    expect(validateDraft(workDraft({ credentialType: CredentialType.Degree }), enterprise).credentialType).toMatch(/không được cấp/);
  });

  it("tên văn bằng và số hiệu", () => {
    expect(validateDraft(degreeDraft({ title: "  " }), education).title).toMatch(/Nhập tên văn bằng/);
    expect(validateDraft(degreeDraft({ title: "A".repeat(TITLE_MAX_LENGTH + 1) }), education).title).toMatch(/Tối đa/);
    expect(validateDraft(degreeDraft({ credentialNo: "   " }), education).credentialNo).toBe("Nhập số hiệu chứng chỉ");
    expect(validateDraft(degreeDraft({ credentialNo: "X".repeat(65) }), education).credentialNo).toMatch(/tối đa 64/);
  });

  it("ngày cấp không ở tương lai, ngày hết hạn phải sau hôm nay", () => {
    expect(validateDraft(degreeDraft({ issueDate: "2026-11-22" }), education).issueDate).toMatch(/tương lai/);
    expect(validateDraft(degreeDraft({ issueDate: "2026-02-30" }), education).issueDate).toBe("Chọn ngày cấp");
    expect(validateDraft(degreeDraft({ expiryDate: TODAY }), education).expiryDate).toMatch(/sau hôm nay/);
    expect(validateDraft(degreeDraft({ expiryDate: "2026-11-22" }), education).expiryDate).toBeUndefined();
  });

  it("bằng tốt nghiệp: bắt buộc ngành, năm tốt nghiệp hợp lệ, GPA trong thang điểm", () => {
    expect(validateDraft(degreeDraft({ major: "" }), education).major).toMatch(/Nhập ngành học/);
    expect(validateDraft(degreeDraft({ institution: "" }), education).institution).toMatch(/Nhập tên trường/);
    expect(validateDraft(degreeDraft({ graduationYear: "1949" }), education).graduationYear).toMatch(/1950/);
    expect(validateDraft(degreeDraft({ graduationYear: "20x6" }), education).graduationYear).toMatch(/1950/);
    expect(validateDraft(degreeDraft({ graduationYear: "2027" }), education).graduationYear).toMatch(/sau năm cấp/);
    expect(validateDraft(degreeDraft({ gpa: "4,5" }), education).gpa).toBe("GPA phải nằm trong khoảng 0 – 4");
    expect(validateDraft(degreeDraft({ gpa: "8.5", gpaScale: 10 }), education).gpa).toBeUndefined();
    expect(validateDraft(degreeDraft({ gpa: "abc" }), education).gpa).toMatch(/GPA phải là số/);
    expect(validateDraft(degreeDraft({ gpa: "" }), education).gpa).toBeUndefined();
  });

  it("xác nhận kinh nghiệm: bắt buộc vị trí, ngày bắt đầu, ngày kết thúc không trước ngày bắt đầu", () => {
    expect(validateDraft(workDraft({ position: "" }), enterprise).position).toMatch(/Nhập vị trí/);
    expect(validateDraft(workDraft({ startDate: "" }), enterprise).startDate).toBe("Chọn ngày bắt đầu");
    expect(validateDraft(workDraft({ startDate: "2026-12-01" }), enterprise).startDate).toMatch(/tương lai/);
    expect(validateDraft(workDraft({ endDate: "2024-06-30" }), enterprise).endDate).toMatch(/sau ngày bắt đầu/);
  });

  it("file bằng: bắt buộc, đúng loại, không rỗng, không quá giới hạn backend", () => {
    expect(validateDraft(degreeDraft({ documentFile: null }), education).documentFile).toMatch(/Chọn file/);
    const text = new File(["hello"], "a.txt", { type: "text/plain" });
    expect(validateDraft(degreeDraft({ documentFile: text }), education).documentFile).toMatch(/PDF, PNG hoặc JPG/);
    const empty = new File([], "rong.pdf", { type: "application/pdf" });
    expect(validateDraft(degreeDraft({ documentFile: empty }), education).documentFile).toBe("File rỗng");
    const big = fileOfSize(MAX_UPLOAD_MB * 1024 * 1024 + 1);
    expect(validateDraft(degreeDraft({ documentFile: big }), education).documentFile).toMatch(`${MAX_UPLOAD_MB} MB`);
  });

  it("bảng điểm chỉ nhận PDF; xác nhận kinh nghiệm không có bảng điểm", () => {
    expect(validateDraft(degreeDraft({ transcriptFile: PNG }), education).transcriptFile).toBe("File phải là PDF");
    expect(validateDraft(degreeDraft({ transcriptFile: null }), education).transcriptFile).toBeUndefined();
    expect(validateDraft(workDraft({ transcriptFile: PNG }), enterprise).transcriptFile).toBeUndefined();
    expect(acceptsTranscript(CredentialType.Degree)).toBe(true);
    expect(acceptsTranscript(CredentialType.Certificate)).toBe(true);
    expect(acceptsTranscript(CredentialType.WorkExperience)).toBe(false);
  });
});

describe("toIssuanceForm", () => {
  it("bằng tốt nghiệp: chuẩn hóa ví, số hiệu, GPA và gắn link Verifier vào metadata", () => {
    const form = toIssuanceForm(degreeDraft(), UIT, ORIGIN);
    expect(form).toMatchObject({
      holderAddress: HOLDER,
      holderName: "Nguyễn Văn A",
      credentialNo: "UIT-2026-HTTT-000123",
      type: "Degree",
      title: "Bằng Kỹ sư Hệ thống thông tin",
      issuer: { name: UIT.name, address: UIT.account, type: "Education", website: "https://www.uit.edu.vn" },
      issueDate: "2026-06-30",
      expiryDate: null,
      gpa: { value: 3.45, scale: 4 },
      program: { institution: UIT.name, major: "Hệ thống thông tin", degreeLevel: "Kỹ sư", graduationYear: 2026 },
      documentFile: PDF,
      transcriptFile: TRANSCRIPT,
    });
    expect(form.employment).toBeUndefined();
    const link = new URL(form.externalUrl!);
    expect(link.origin + link.pathname).toBe(`${ORIGIN}/verify`);
    expect(link.searchParams.get("no")).toBe("UIT-2026-HTTT-000123");
    expect(link.searchParams.get("holder")).toBe(HOLDER);
  });

  it("bằng tốt nghiệp không nhập GPA / trình độ → không băm GPA, bỏ degreeLevel", () => {
    const form = toIssuanceForm(degreeDraft({ gpa: "", degreeLevel: " " }), UIT, ORIGIN);
    expect(form.gpa).toBeNull();
    expect(form.program?.degreeLevel).toBeUndefined();
  });

  it("xác nhận kinh nghiệm: có employment, không có program / GPA / bảng điểm", () => {
    const form = toIssuanceForm(workDraft({ gpa: "3.2", transcriptFile: TRANSCRIPT, expiryDate: "2027-12-31" }), COMPANY, ORIGIN);
    expect(form.type).toBe("WorkExperience");
    expect(form.issuer).toEqual({ name: COMPANY.name, address: COMPANY.account, type: "Enterprise", website: undefined });
    expect(form.employment).toEqual({ position: "Kỹ sư phần mềm", department: undefined, startDate: "2024-07-01", endDate: "2026-10-31" });
    expect(form.program).toBeUndefined();
    expect(form.gpa).toBeNull();
    expect(form.transcriptFile).toBeNull();
    expect(form.expiryDate).toBe("2027-12-31");
  });

  it("ném lỗi nếu chưa chọn file bằng", () => {
    expect(() => toIssuanceForm(degreeDraft({ documentFile: null }), UIT, ORIGIN)).toThrow(/file bằng/);
  });
});

describe("verifierUrl", () => {
  it("encode đúng số hiệu có dấu / ký tự đặc biệt, không có phần bí mật", () => {
    const url = new URL(verifierUrl(ORIGIN, "SỐ 01/2026 #A&B", HOLDER));
    expect(url.searchParams.get("no")).toBe("SỐ 01/2026 #A&B");
    expect(url.searchParams.get("holder")).toBe(HOLDER);
    expect(url.hash).toBe("");
    expect(new URL(verifierUrl(ORIGIN, "UIT-1")).searchParams.has("holder")).toBe(false);
  });
});

describe("credentialIdFromReceipt", () => {
  const iface = new Interface(registryAbi as InterfaceAbi);
  const REGISTRY = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  const SBT = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";

  function issuedLog(credentialId: bigint, address = REGISTRY) {
    const { data, topics } = iface.encodeEventLog("CredentialIssued", [
      credentialId,
      UIT.account,
      HOLDER,
      "UIT-2026-HTTT-000123",
      CredentialType.Degree,
    ]);
    return { address, data, topics };
  }

  // Transfer của CredentialSBT (mint) nằm cùng biên nhận nhưng không thuộc ABI của CredentialRegistry
  const transferLog = {
    address: SBT,
    topics: [id("Transfer(address,address,uint256)"), ZeroHash, ZeroHash, ZeroHash],
    data: "0x",
  };

  it("đọc credentialId từ event CredentialIssued, bỏ qua log của hợp đồng khác", () => {
    expect(credentialIdFromReceipt({ logs: [transferLog, issuedLog(7n)] }, REGISTRY)).toBe(7n);
    expect(credentialIdFromReceipt({ logs: [issuedLog(3n, REGISTRY.toLowerCase())] }, REGISTRY)).toBe(3n);
    expect(credentialIdFromReceipt({ logs: [issuedLog(5n)] })).toBe(5n);
  });

  it("không có event của đúng hợp đồng → null", () => {
    expect(credentialIdFromReceipt({ logs: [] }, REGISTRY)).toBeNull();
    expect(credentialIdFromReceipt({ logs: [transferLog] }, REGISTRY)).toBeNull();
    expect(credentialIdFromReceipt({ logs: [issuedLog(7n, SBT)] }, REGISTRY)).toBeNull();
  });
});

describe("gói bí mật", () => {
  const secret = {
    version: 1 as const,
    credentialNo: "UIT-2026-HTTT-000123",
    salt: `0x${"ab".repeat(32)}`,
    transcriptKey: "q4Fz2kCw0b8hR3mPp9xY1vT6nL5sJ7dE2gH8kM4nB0c",
  };

  it("JSON gọn cho QR, đọc lại được đúng gói", () => {
    const json = secretBundleJson(secret);
    expect(json).not.toContain("\n");
    expect(JSON.parse(json)).toEqual(secret);
    expect(JSON.parse(secretBundleJson(secret, true))).toEqual(secret);
  });

  it("tên file tải về an toàn, bỏ dấu tiếng Việt", () => {
    expect(secretBundleFileName("UIT-2026-HTTT-000123")).toBe("goi-bi-mat-UIT-2026-HTTT-000123.json");
    expect(secretBundleFileName("ĐHQG/2026 SỐ 01")).toBe("goi-bi-mat-DHQG-2026-SO-01.json");
    expect(secretBundleFileName("///")).toBe("goi-bi-mat-chung-chi.json");
  });
});

describe("revocationReasonError", () => {
  it("bắt buộc nhập lý do, giới hạn độ dài", () => {
    expect(revocationReasonError("   ")).toBe("Nhập lý do thu hồi");
    expect(revocationReasonError("A".repeat(REASON_MAX_LENGTH + 1))).toMatch(`${REASON_MAX_LENGTH}`);
    expect(revocationReasonError(" Cấp nhầm thông tin ")).toBeNull();
  });
});
