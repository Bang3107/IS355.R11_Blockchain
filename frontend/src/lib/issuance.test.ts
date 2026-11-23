import { ZeroHash } from "ethers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { decryptFile, hashPersonalField, sha256File } from "./crypto";
import { setUploadAuthProvider } from "./ipfs";
import { expiryToTimestamp, prepareIssuance, type IssuanceForm, type IssuanceStep } from "./issuance";
import { CredentialType } from "./types";

/* prepareIssuance() với backend giả: kiểm tra hash, mã hóa, thứ tự upload và gói bí mật. */
const CIDS = {
  document: "bafkreidocumentdocumentdocumentdocumentdocumentdocumentdoc",
  transcript: "bafkreitranscripttranscripttranscripttranscripttranscript",
  metadata: "bafkreimetadatametadatametadatametadatametadatametadatameta",
};

interface Uploaded {
  name: string;
  bytes?: Uint8Array<ArrayBuffer>;
  json?: { name: string; content: Record<string, unknown> };
}

function mockBackend() {
  const uploads: Uploaded[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith("/api/ipfs/json")) {
        const json = JSON.parse(init?.body as string);
        uploads.push({ name: json.name, json });
        return Response.json({ cid: CIDS.metadata, size: 1, sha256: "0x", gatewayUrl: "" });
      }
      const form = init?.body as FormData;
      const file = form.get("file") as Blob;
      const name = String(form.get("name"));
      uploads.push({ name, bytes: new Uint8Array(await file.arrayBuffer()) });
      const cid = name.endsWith(".enc") ? CIDS.transcript : CIDS.document;
      return Response.json({ cid, size: file.size, sha256: await sha256File(file), gatewayUrl: "" });
    }),
  );
  return uploads;
}

const PDF = new File(["%PDF-1.7 VeriCred sample diploma"], "bang.pdf", { type: "application/pdf" });
const TRANSCRIPT = new File(["%PDF-1.7 Bảng điểm: GPA 3.45/4"], "bang-diem.pdf", { type: "application/pdf" });

const FORM: IssuanceForm = {
  holderAddress: "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
  holderName: "Nguyễn Văn A",
  citizenId: "079 205 001 234",
  credentialNo: " UIT-2026-HTTT-000123 ",
  type: "Degree",
  title: "Bằng Kỹ sư Hệ thống thông tin",
  issuer: {
    name: "Trường ĐH Công nghệ Thông tin - ĐHQG-HCM",
    address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    type: "Education",
  },
  issueDate: "2026-06-30",
  gpa: { value: 3.45, scale: 4 },
  program: { institution: "Trường ĐH Công nghệ Thông tin - ĐHQG-HCM", major: "Hệ thống thông tin", graduationYear: 2026 },
  documentFile: PDF,
  transcriptFile: TRANSCRIPT,
};

beforeEach(() => {
  // Chữ ký ví giả — RBAC upload được kiểm ở ipfs.test.ts và backend
  setUploadAuthProvider(async () => ({ address: FORM.issuer.address, issuedAt: 1764000000, signature: "0xsig" }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  setUploadAuthProvider(null);
});

describe("issuance.ts", () => {
  it("prepareIssuance: băm, mã hóa, upload và trả về IssueRequest + gói bí mật", async () => {
    const uploads = mockBackend();
    const steps: IssuanceStep[] = [];

    const { request, secret, metadata } = await prepareIssuance(FORM, (s) => steps.push(s));

    expect(steps).toEqual(["hashing", "encrypting", "uploading-document", "uploading-transcript", "uploading-metadata"]);
    expect(request).toMatchObject({
      holder: FORM.holderAddress,
      credentialNo: "UIT-2026-HTTT-000123",
      credentialType: CredentialType.Degree,
      documentHash: await sha256File(PDF),
      documentCID: CIDS.document,
      transcriptCID: CIDS.transcript,
      metadataCID: CIDS.metadata,
      expiresAt: 0n,
    });
    expect(request.citizenIdHash).toBe(hashPersonalField(secret.salt, "CCCD", "079205001234"));
    expect(request.gpaHash).toBe(hashPersonalField(secret.salt, "GPA", "3.45/4"));
    expect(secret).toMatchObject({ version: 1, credentialNo: "UIT-2026-HTTT-000123" });
    expect(secret.transcriptKey).toBeTruthy();

    // Bảng điểm lên IPFS ở dạng mã hóa, giải mã lại được bằng khóa trong gói bí mật + IV trong metadata
    const enc = uploads.find((u) => u.name.endsWith(".enc"))!;
    expect(new TextDecoder().decode(enc.bytes)).not.toContain("GPA");
    const plain = await decryptFile(
      new Blob([enc.bytes!]),
      secret.transcriptKey!,
      metadata.credential.transcript!.iv,
      "application/pdf",
    );
    expect(await plain.text()).toBe(await TRANSCRIPT.text());

    // Metadata gửi lên backend không chứa dữ liệu nhạy cảm
    const sent = JSON.stringify(uploads.find((u) => u.json)!.json);
    for (const secretText of ["079205001234", "3.45", secret.salt.slice(2), secret.transcriptKey!]) {
      expect(sent).not.toContain(secretText);
    }
    expect(metadata.credential.document.cid).toBe(CIDS.document);
    expect(metadata.credential.privacy.fields).toEqual(["CCCD", "GPA"]);
  });

  it("không có GPA / bảng điểm → gpaHash = 0, transcriptCID rỗng, gói bí mật không có khóa", async () => {
    const uploads = mockBackend();

    const { request, secret, metadata } = await prepareIssuance({ ...FORM, gpa: null, transcriptFile: null });

    expect(request.gpaHash).toBe(ZeroHash);
    expect(request.transcriptCID).toBe("");
    expect(secret.transcriptKey).toBeUndefined();
    expect(metadata.credential.transcript).toBeUndefined();
    expect(metadata.credential.privacy.fields).toEqual(["CCCD"]);
    expect(uploads).toHaveLength(2);
  });

  it("từ chối file bằng sai định dạng và CCCD sai trước khi upload", async () => {
    const uploads = mockBackend();

    await expect(
      prepareIssuance({ ...FORM, documentFile: new File(["x"], "a.txt", { type: "text/plain" }) }),
    ).rejects.toThrow("PDF, PNG hoặc JPG");
    await expect(prepareIssuance({ ...FORM, citizenId: "123" })).rejects.toThrow("12 chữ số");
    await expect(prepareIssuance({ ...FORM, credentialNo: "   " })).rejects.toThrow("Nhập số hiệu");
    expect(uploads).toHaveLength(0);
  });

  it("chuẩn hóa số hiệu (trim + viết hoa) ở mọi nơi: request, metadata, gói bí mật, tên file upload", async () => {
    const uploads = mockBackend();

    const { request, secret, metadata } = await prepareIssuance({ ...FORM, credentialNo: "  uit-2026-httt-000123 " });

    expect(request.credentialNo).toBe("UIT-2026-HTTT-000123");
    expect(secret.credentialNo).toBe("UIT-2026-HTTT-000123");
    expect(metadata.credential.credentialNo).toBe("UIT-2026-HTTT-000123");
    expect(uploads.every((u) => u.name.startsWith("UIT-2026-HTTT-000123-"))).toBe(true);
  });

  it("expiryToTimestamp: cuối ngày giờ Việt Nam; trống = 0", () => {
    expect(expiryToTimestamp(null)).toBe(0n);
    expect(expiryToTimestamp("2030-01-01")).toBe(BigInt(Date.UTC(2030, 0, 1, 16, 59, 59) / 1000));
    expect(() => expiryToTimestamp("01/01/2030")).toThrow();
  });
});
