import { ZeroHash } from "ethers";

import { encryptFile, formatGpa, generateSalt, hashPersonalField, normalizeCitizenId, sha256File } from "./crypto";
import { credentialNoError, normalizeCredentialNo } from "./format";
import { uploadFile, uploadJson, type UploadResult } from "./ipfs";
import { buildCredentialMetadata, type CredentialMetadata, type MetadataCredentialType } from "./metadata";
import type { SecretBundle } from "./share";
import { CredentialType, type IssueRequest } from "./types";

/*
 * Chuẩn bị dữ liệu phát hành (Issuer Portal) — Tiêu chí 2 + 3 · Phụ trách: Bảo
 * Gom phần “băm / mã hóa / upload IPFS / metadata” thành 1 hàm để nút “Ký xác nhận” chỉ cần:
 *
 *   const prepared = await prepareIssuance(form, setStep);
 *   const tx = await registry.issueCredential(prepared.request);   // MetaMask ký
 *   // sau khi tx thành công → hiển thị prepared.secret (QR + tải JSON) cho sinh viên
 *
 * CCCD, GPA, salt, khóa bảng điểm KHÔNG bao giờ rời trình duyệt ở dạng rõ.
 */

export const DOCUMENT_MIME_TYPES = ["application/pdf", "image/png", "image/jpeg"] as const;
export type DocumentMimeType = (typeof DOCUMENT_MIME_TYPES)[number];

export interface IssuanceForm {
  holderAddress: string;
  holderName: string;
  /** CCCD người nhận (chưa chuẩn hóa cũng được) */
  citizenId: string;
  credentialNo: string;
  type: MetadataCredentialType;
  title: string;
  issuer: { name: string; address: string; type: "Education" | "Enterprise"; website?: string };
  /** YYYY-MM-DD */
  issueDate: string;
  /** YYYY-MM-DD — bỏ trống = vô thời hạn */
  expiryDate?: string | null;
  /** GPA (bằng tốt nghiệp) — bỏ trống thì gpaHash = 0x00…00 */
  gpa?: { value: number; scale: 4 | 10 } | null;
  program?: { institution: string; major: string; degreeLevel?: string; graduationYear: number };
  employment?: { position: string; department?: string; startDate: string; endDate?: string | null };
  /** File bằng/chứng chỉ gốc (PDF/PNG/JPG) — công khai trên IPFS */
  documentFile: File;
  /** File bảng điểm — sẽ được mã hóa AES-GCM trước khi upload */
  transcriptFile?: File | null;
  /** Link Verifier đưa vào metadata (external_url) */
  externalUrl?: string;
}

export type IssuanceStep = "hashing" | "encrypting" | "uploading-document" | "uploading-transcript" | "uploading-metadata";

export const ISSUANCE_STEP_LABEL: Record<IssuanceStep, string> = {
  hashing: "Băm CCCD/GPA và tính SHA-256 file bằng",
  encrypting: "Mã hóa bảng điểm (AES-GCM-256)",
  "uploading-document": "Ký xác nhận quyền upload trong MetaMask (miễn phí) rồi upload file bằng lên IPFS",
  "uploading-transcript": "Upload bảng điểm đã mã hóa lên IPFS",
  "uploading-metadata": "Upload metadata JSON lên IPFS",
};

export interface PreparedIssuance {
  /** Truyền thẳng vào registry.issueCredential(request) */
  request: IssueRequest;
  /** Gói bí mật giao cho sinh viên (salt + khóa bảng điểm) — KHÔNG lưu lên server/IPFS */
  secret: SecretBundle;
  metadata: CredentialMetadata;
  uploads: { document: UploadResult; transcript: UploadResult | null; metadata: UploadResult };
}

/** Ngày hết hạn YYYY-MM-DD → Unix timestamp (giây) cuối ngày theo giờ Việt Nam; trống → 0n (vô thời hạn). */
export function expiryToTimestamp(expiryDate?: string | null): bigint {
  if (!expiryDate) return 0n;
  const ms = Date.parse(`${expiryDate}T23:59:59+07:00`);
  if (Number.isNaN(ms)) throw new Error("Ngày hết hạn không hợp lệ (định dạng YYYY-MM-DD)");
  return BigInt(Math.floor(ms / 1000));
}

export async function prepareIssuance(
  form: IssuanceForm,
  onStep?: (step: IssuanceStep) => void,
): Promise<PreparedIssuance> {
  const mimeType = form.documentFile.type as DocumentMimeType;
  if (!DOCUMENT_MIME_TYPES.includes(mimeType)) {
    throw new Error("File bằng phải là PDF, PNG hoặc JPG");
  }
  // Chuẩn hóa giống hệt lúc Verifier tra cứu (trim + viết hoa…) — hợp đồng so khớp từng byte
  const credentialNo = normalizeCredentialNo(form.credentialNo);
  const credentialNoProblem = credentialNoError(credentialNo);
  if (credentialNoProblem) throw new Error(credentialNoProblem);
  const expiresAt = expiryToTimestamp(form.expiryDate);

  // 1. Băm dữ liệu cá nhân + hash file bằng (toàn bộ trên trình duyệt)
  onStep?.("hashing");
  const salt = generateSalt();
  const citizenIdHash = hashPersonalField(salt, "CCCD", normalizeCitizenId(form.citizenId));
  const gpaHash = form.gpa ? hashPersonalField(salt, "GPA", formatGpa(form.gpa.value, form.gpa.scale)) : ZeroHash;
  const documentHash = await sha256File(form.documentFile);

  // 2. Mã hóa bảng điểm
  let encrypted: Awaited<ReturnType<typeof encryptFile>> | null = null;
  if (form.transcriptFile) {
    onStep?.("encrypting");
    encrypted = await encryptFile(form.transcriptFile);
  }

  // 3. Upload file bằng (công khai) — backend trả SHA-256 của đúng byte đã nhận → đối chiếu
  onStep?.("uploading-document");
  const fileName = form.documentFile.name || "document";
  const document = await uploadFile(form.documentFile, `${credentialNo}-${fileName}`);
  if (document.sha256.toLowerCase() !== documentHash) {
    throw new Error("SHA-256 file bằng trên IPFS không khớp với file gốc — vui lòng upload lại");
  }

  // 4. Upload bảng điểm đã mã hóa
  let transcript: UploadResult | null = null;
  if (encrypted) {
    onStep?.("uploading-transcript");
    transcript = await uploadFile(encrypted.blob, `${credentialNo}-bang-diem.enc`);
  }

  // 5. Metadata JSON (không chứa CCCD, GPA, salt, khóa) → upload (backend validate theo lược đồ)
  onStep?.("uploading-metadata");
  const metadata = buildCredentialMetadata(
    {
      credentialNo,
      type: form.type,
      title: form.title.trim(),
      issuer: form.issuer,
      holder: { name: form.holderName.trim(), address: form.holderAddress },
      issueDate: form.issueDate,
      expiryDate: form.expiryDate || null,
      program: form.program,
      employment: form.employment,
      document: { cid: document.cid, sha256: documentHash, mimeType, fileName },
      transcript:
        encrypted && transcript
          ? {
              cid: transcript.cid,
              encrypted: true,
              algorithm: "AES-GCM-256",
              iv: encrypted.ivB64,
              mimeType: form.transcriptFile?.type || "application/pdf",
            }
          : undefined,
    },
    { externalUrl: form.externalUrl, hashedFields: form.gpa ? ["CCCD", "GPA"] : ["CCCD"] },
  );
  const metadataUpload = await uploadJson(metadata, `${credentialNo}-metadata`);

  return {
    request: {
      holder: form.holderAddress,
      credentialNo,
      credentialType: CredentialType[form.type],
      title: form.title.trim(),
      citizenIdHash,
      gpaHash,
      documentHash,
      documentCID: document.cid,
      transcriptCID: transcript?.cid ?? "",
      metadataCID: metadataUpload.cid,
      expiresAt,
    },
    secret: {
      version: 1,
      credentialNo,
      salt,
      ...(encrypted && { transcriptKey: encrypted.keyB64 }),
    },
    metadata,
    uploads: { document, transcript, metadata: metadataUpload },
  };
}
