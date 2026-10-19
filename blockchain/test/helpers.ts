import type { NetworkConnection } from "hardhat/types/network";

import { sha256, solidityPackedKeccak256, toUtf8Bytes, ZeroHash } from "ethers";

// Giá trị enum phải khớp thứ tự khai báo trong CredentialRegistry.sol
export const IssuerType = { Education: 0, Enterprise: 1 } as const;
export const CredentialType = { Degree: 0, Certificate: 1, WorkExperience: 2 } as const;
export const CredentialStatus = { NotFound: 0, Valid: 1, Revoked: 2, Expired: 3 } as const;

// Dữ liệu giả lập — KHÔNG dùng dữ liệu cá nhân thật trong repo
export const SAMPLE = {
  credentialNo: "UIT-2026-HTTT-000123",
  title: "Bằng Kỹ sư Hệ thống thông tin",
  citizenId: "079205001234",
  gpa: "3.45/4",
  salt: "0x" + "11".repeat(32),
  documentCID: "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi",
  transcriptCID: "bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku",
  metadataCID: "bafkreidvbhs33ighmljlvr7zbv2ywwzcmp5adtf4kqvlly67cy56bdtmve",
};

/**
 * Lược đồ băm dữ liệu cá nhân (xem docs/04-ipfs-va-bao-mat-du-lieu.md):
 *   hash = keccak256(abi.encodePacked(bytes32 salt, string "<LABEL>:<value>"))
 * Frontend (ethers) và backend (Web3.py) phải cho ra cùng kết quả.
 */
export function personalDataHash(salt: string, label: "CCCD" | "GPA", value: string): string {
  return solidityPackedKeccak256(["bytes32", "string"], [salt, `${label}:${value}`]);
}

/** SHA-256 của nội dung file (ở đây giả lập bằng chuỗi). */
export function documentHash(content: string): string {
  return sha256(toUtf8Bytes(content));
}

export interface IssueRequest {
  holder: string;
  credentialNo: string;
  credentialType: number;
  title: string;
  citizenIdHash: string;
  gpaHash: string;
  documentHash: string;
  documentCID: string;
  transcriptCID: string;
  metadataCID: string;
  expiresAt: bigint;
}

/** Tạo IssueRequest hợp lệ (bằng tốt nghiệp) — ghi đè field bất kỳ qua `overrides`. */
export function buildIssueRequest(holder: string, overrides: Partial<IssueRequest> = {}): IssueRequest {
  return {
    holder,
    credentialNo: SAMPLE.credentialNo,
    credentialType: CredentialType.Degree,
    title: SAMPLE.title,
    citizenIdHash: personalDataHash(SAMPLE.salt, "CCCD", SAMPLE.citizenId),
    gpaHash: personalDataHash(SAMPLE.salt, "GPA", SAMPLE.gpa),
    documentHash: documentHash("VeriCred sample diploma"),
    documentCID: SAMPLE.documentCID,
    transcriptCID: SAMPLE.transcriptCID,
    metadataCID: SAMPLE.metadataCID,
    expiresAt: 0n,
    ...overrides,
  };
}

export const EMPTY_HASH = ZeroHash;

/**
 * Fixture dùng chung: deploy 2 hợp đồng, cấp MINTER_ROLE cho Registry,
 * đăng ký 1 trường học (uit) và 1 doanh nghiệp (company) làm issuer tin cậy.
 */
export async function deployVeriCredFixture({ ethers }: NetworkConnection) {
  const [admin, uit, company, student, other] = await ethers.getSigners();

  const sbt = await ethers.deployContract("CredentialSBT", [admin.address]);
  const registry = await ethers.deployContract("CredentialRegistry", [admin.address, await sbt.getAddress()]);
  await sbt.grantRole(await sbt.MINTER_ROLE(), await registry.getAddress());

  await registry.addIssuer(
    uit.address,
    "Trường ĐH Công nghệ Thông tin - ĐHQG-HCM",
    IssuerType.Education,
    "https://www.uit.edu.vn",
  );
  await registry.addIssuer(company.address, "Công ty TNHH ABC", IssuerType.Enterprise, "https://abc.example");

  return { sbt, registry, admin, uit, company, student, other };
}
