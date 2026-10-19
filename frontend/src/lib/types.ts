import type { Result } from "ethers";

/*
 * Kiểu dữ liệu phản chiếu struct/enum trong blockchain/contracts/CredentialRegistry.sol.
 * Giá trị enum phải khớp đúng thứ tự khai báo trong Solidity.
 */

export const IssuerType = { Education: 0, Enterprise: 1 } as const;
export type IssuerType = (typeof IssuerType)[keyof typeof IssuerType];

export const CredentialType = { Degree: 0, Certificate: 1, WorkExperience: 2 } as const;
export type CredentialType = (typeof CredentialType)[keyof typeof CredentialType];

export const CredentialStatus = { NotFound: 0, Valid: 1, Revoked: 2, Expired: 3 } as const;
export type CredentialStatus = (typeof CredentialStatus)[keyof typeof CredentialStatus];

export const ISSUER_TYPE_LABEL: Record<IssuerType, string> = {
  0: "Cơ sở giáo dục",
  1: "Doanh nghiệp",
};

export const CREDENTIAL_TYPE_LABEL: Record<CredentialType, string> = {
  0: "Bằng tốt nghiệp",
  1: "Chứng chỉ",
  2: "Xác nhận kinh nghiệm làm việc",
};

export const CREDENTIAL_STATUS_LABEL: Record<CredentialStatus, string> = {
  0: "Không tồn tại",
  1: "Hợp lệ",
  2: "Đã thu hồi",
  3: "Hết hạn",
};

/** Loại chứng chỉ mỗi loại issuer được cấp — khớp _isTypeAllowed() trong contract. */
export const ALLOWED_CREDENTIAL_TYPES: Record<IssuerType, CredentialType[]> = {
  0: [CredentialType.Degree, CredentialType.Certificate],
  1: [CredentialType.Certificate, CredentialType.WorkExperience],
};

export interface Issuer {
  account: string;
  name: string;
  issuerType: IssuerType;
  website: string;
  active: boolean;
  /** Unix timestamp (giây); 0 = chưa từng đăng ký */
  registeredAt: number;
}

export interface Credential {
  id: bigint;
  credentialNo: string;
  title: string;
  credentialType: CredentialType;
  issuer: string;
  holder: string;
  issuedAt: number;
  expiresAt: number;
  revokedAt: number;
  revoked: boolean;
  citizenIdHash: string;
  gpaHash: string;
  documentHash: string;
  documentCID: string;
  transcriptCID: string;
  metadataCID: string;
  revocationReason: string;
}

/** Tham số của CredentialRegistry.issueCredential(IssueRequest). */
export interface IssueRequest {
  holder: string;
  credentialNo: string;
  credentialType: CredentialType;
  title: string;
  citizenIdHash: string;
  gpaHash: string;
  documentHash: string;
  documentCID: string;
  transcriptCID: string;
  metadataCID: string;
  /** Unix timestamp (giây), 0n = vô thời hạn */
  expiresAt: bigint;
}

export interface VerificationResult {
  isValid: boolean;
  status: CredentialStatus;
  credential: Credential | null;
}

export function parseIssuer(account: string, r: Result): Issuer {
  return {
    account,
    name: r.name,
    issuerType: Number(r.issuerType) as IssuerType,
    website: r.website,
    active: r.active,
    registeredAt: Number(r.registeredAt),
  };
}

export function parseCredential(r: Result): Credential {
  return {
    id: r.id,
    credentialNo: r.credentialNo,
    title: r.title,
    credentialType: Number(r.credentialType) as CredentialType,
    issuer: r.issuer,
    holder: r.holder,
    issuedAt: Number(r.issuedAt),
    expiresAt: Number(r.expiresAt),
    revokedAt: Number(r.revokedAt),
    revoked: r.revoked,
    citizenIdHash: r.citizenIdHash,
    gpaHash: r.gpaHash,
    documentHash: r.documentHash,
    documentCID: r.documentCID,
    transcriptCID: r.transcriptCID,
    metadataCID: r.metadataCID,
    revocationReason: r.revocationReason,
  };
}

/** Kết quả của verifyCredential(): [isValid, status, credential]. */
export function parseVerification([isValid, status, credential]: Result): VerificationResult {
  const s = Number(status) as CredentialStatus;
  return {
    isValid,
    status: s,
    credential: s === CredentialStatus.NotFound ? null : parseCredential(credential),
  };
}
