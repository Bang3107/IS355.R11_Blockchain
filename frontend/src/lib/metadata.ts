/*
 * Metadata JSON của chứng chỉ — Tiêu chí 3 · Phụ trách: Bảo
 * Lược đồ chuẩn: shared/schemas/credential-metadata.schema.json (backend validate trước khi pin).
 * Ví dụ: shared/examples/metadata.degree.example.json
 * Tương thích metadata ERC-721 (name, description, image, attributes) để MetaMask hiển thị NFT.
 */

export type MetadataCredentialType = "Degree" | "Certificate" | "WorkExperience";

export interface MetadataAttribute {
  trait_type: string;
  value: string | number;
  display_type?: "number" | "date";
}

export interface CredentialMetadata {
  name: string;
  description: string;
  /** ipfs://<CID ảnh> — ảnh bằng (nếu là ảnh) hoặc ảnh huy hiệu mặc định */
  image?: string;
  external_url?: string;
  attributes: MetadataAttribute[];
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

export type CredentialMetadataInput = Omit<CredentialMetadata["credential"], "schemaVersion" | "privacy">;

export interface BuildMetadataOptions {
  /** Link Verifier Tool của chứng chỉ (VD `${origin}/verify?no=...`) */
  externalUrl?: string;
  /** ipfs://<CID> ảnh hiển thị NFT; mặc định dùng chính file bằng nếu là ảnh PNG/JPG */
  image?: string;
  /** Trường dữ liệu cá nhân đã băm on-chain; mặc định Degree: CCCD + GPA, loại khác: CCCD */
  hashedFields?: Array<"CCCD" | "GPA">;
}

export const HASH_SCHEME = "keccak256(abi.encodePacked(bytes32 salt, string label:value))";

const TYPE_LABEL: Record<MetadataCredentialType, string> = {
  Degree: "Bằng tốt nghiệp",
  Certificate: "Chứng chỉ",
  WorkExperience: "Xác nhận kinh nghiệm làm việc",
};

const DESCRIPTION_PREFIX: Record<MetadataCredentialType, string> = {
  Degree: "Văn bằng tốt nghiệp",
  Certificate: "Chứng chỉ",
  WorkExperience: "Xác nhận kinh nghiệm làm việc",
};

/**
 * Dựng metadata từ dữ liệu form Issuer Portal + kết quả upload file.
 *  - Chỉ chép đúng các trường có trong lược đồ (whitelist) → CCCD, GPA, salt, khóa giải mã
 *    có lỡ nằm trong `input` cũng KHÔNG lọt vào metadata công khai.
 *  - Ném lỗi nếu thiếu dữ liệu bắt buộc theo loại (Degree cần program, WorkExperience cần employment).
 */
export function buildCredentialMetadata(input: CredentialMetadataInput, options: BuildMetadataOptions = {}): CredentialMetadata {
  const { credentialNo, type, title, issuer, holder, issueDate, program, employment, document, transcript } = input;

  if (type === "Degree" && !program) throw new Error("Bằng tốt nghiệp phải có thông tin trường, ngành, năm tốt nghiệp");
  if (type === "WorkExperience" && !employment) throw new Error("Xác nhận kinh nghiệm phải có vị trí và ngày bắt đầu");

  const credential: CredentialMetadata["credential"] = {
    schemaVersion: "1.0",
    credentialNo,
    type,
    title,
    issuer: compact({ name: issuer.name, address: issuer.address, type: issuer.type, website: issuer.website || undefined }),
    holder: { name: holder.name, address: holder.address },
    issueDate,
    expiryDate: input.expiryDate ?? null,
    ...(program && {
      program: compact({
        institution: program.institution,
        major: program.major,
        degreeLevel: program.degreeLevel || undefined,
        graduationYear: program.graduationYear,
      }),
    }),
    ...(employment && {
      employment: compact({
        position: employment.position,
        department: employment.department || undefined,
        startDate: employment.startDate,
        endDate: employment.endDate ?? null,
      }),
    }),
    document: compact({
      cid: document.cid,
      sha256: document.sha256.toLowerCase(),
      mimeType: document.mimeType,
      fileName: document.fileName || undefined,
    }),
    ...(transcript && {
      transcript: {
        cid: transcript.cid,
        encrypted: true,
        algorithm: "AES-GCM-256",
        iv: transcript.iv,
        mimeType: transcript.mimeType,
      },
    }),
    privacy: {
      hashScheme: HASH_SCHEME,
      fields: options.hashedFields ?? (type === "Degree" ? ["CCCD", "GPA"] : ["CCCD"]),
    },
  };

  const image = options.image ?? (document.mimeType.startsWith("image/") ? `ipfs://${document.cid}` : undefined);

  return compact({
    name: `${title} — ${credentialNo}`,
    description: `${DESCRIPTION_PREFIX[type]} do ${issuer.name} cấp, xác thực trên blockchain bằng VeriCred.`,
    image,
    external_url: options.externalUrl,
    attributes: buildAttributes(input),
    credential,
  });
}

function buildAttributes({ type, issuer, program, employment, issueDate }: CredentialMetadataInput): MetadataAttribute[] {
  const attrs: MetadataAttribute[] = [
    { trait_type: "Loại", value: TYPE_LABEL[type] },
    { trait_type: "Đơn vị cấp", value: issuer.name },
  ];
  if (program) {
    attrs.push({ trait_type: "Ngành", value: program.major });
    if (program.degreeLevel) attrs.push({ trait_type: "Trình độ", value: program.degreeLevel });
    attrs.push({ trait_type: "Năm tốt nghiệp", value: program.graduationYear, display_type: "number" });
  }
  if (employment) {
    attrs.push({ trait_type: "Vị trí", value: employment.position });
    if (employment.department) attrs.push({ trait_type: "Phòng ban", value: employment.department });
  }
  const issuedAt = Date.parse(`${issueDate}T00:00:00Z`);
  if (!Number.isNaN(issuedAt)) {
    attrs.push({ trait_type: "Ngày cấp", value: Math.floor(issuedAt / 1000), display_type: "date" });
  }
  return attrs;
}

/** Bỏ các khóa có giá trị undefined (giữ null) để JSON gọn và khớp lược đồ. */
function compact<T extends object>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}
