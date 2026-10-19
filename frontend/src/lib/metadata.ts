import { todo } from "./todo";

/*
 * Metadata JSON của chứng chỉ — Tiêu chí 3 · Phụ trách: Bảo
 * Lược đồ chuẩn: shared/schemas/credential-metadata.schema.json (backend validate trước khi pin).
 * Ví dụ: shared/examples/metadata.degree.example.json
 * Tương thích metadata ERC-721 (name, description, image, attributes) để MetaMask hiển thị NFT.
 */

export type MetadataCredentialType = "Degree" | "Certificate" | "WorkExperience";

export interface CredentialMetadata {
  name: string;
  description: string;
  /** ipfs://<CID ảnh> — ảnh bằng (nếu là ảnh) hoặc ảnh huy hiệu mặc định */
  image?: string;
  external_url?: string;
  attributes: Array<{ trait_type: string; value: string | number; display_type?: "number" | "date" }>;
  credential: {
    schemaVersion: "1.0";
    credentialNo: string;
    type: MetadataCredentialType;
    title: string;
    issuer: { name: string; address: string; type: "Education" | "Enterprise"; website?: string };
    holder: { name: string; address: string };
    /** YYYY-MM-DD */
    issueDate: string;
    expiryDate?: string | null;
    /** Bắt buộc với Degree: Tên trường, Ngành học, Năm tốt nghiệp */
    program?: { institution: string; major: string; degreeLevel?: string; graduationYear: number };
    /** Bắt buộc với WorkExperience */
    employment?: { position: string; department?: string; startDate: string; endDate?: string | null };
    /** File bằng gốc (công khai) + mã hash SHA-256 của file */
    document: { cid: string; sha256: string; mimeType: string; fileName?: string };
    /** Bảng điểm đã mã hóa AES-GCM (khóa nằm trong gói bí mật, không nằm ở đây) */
    transcript?: { cid: string; encrypted: true; algorithm: "AES-GCM-256"; iv: string; mimeType: string };
    privacy: { hashScheme: string; fields: Array<"CCCD" | "GPA"> };
  };
}

export const HASH_SCHEME = "keccak256(abi.encodePacked(bytes32 salt, string label:value))";

/**
 * TODO(bao): Dựng metadata từ dữ liệu form Issuer Portal + kết quả upload file.
 *  - name = `${title} — ${credentialNo}`; attributes gồm Loại, Đơn vị cấp, Ngành, Năm tốt nghiệp...
 *  - KHÔNG đưa CCCD, GPA, salt, khóa giải mã vào metadata (metadata là công khai).
 *  - Kiểm tra bằng shared/examples/metadata.degree.example.json.
 */
export function buildCredentialMetadata(input: Omit<CredentialMetadata["credential"], "schemaVersion" | "privacy">): CredentialMetadata {
  return todo("bao", "buildCredentialMetadata()", input);
}
