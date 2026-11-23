import { Interface, ZeroAddress, getAddress, isAddress, type InterfaceAbi } from "ethers";

import registryAbi from "../contracts/abi/CredentialRegistry.json";
import { formatGpa, normalizeCitizenId } from "./crypto";
import { credentialNoError, normalizeCredentialNo } from "./format";
import { DOCUMENT_MIME_TYPES, type IssuanceForm } from "./issuance";
import type { MetadataCredentialType } from "./metadata";
import type { SecretBundle } from "./share";
import { ALLOWED_CREDENTIAL_TYPES, CredentialType, IssuerType, type Issuer } from "./types";

/*
 * Logic thuần của Issuer Portal — Tiêu chí 1 + 2 · Phụ trách: Bằng (PB-4)
 * Form → IssuanceForm cho prepareIssuance() (lib/issuance.ts) → issueCredential() → credentialId từ event.
 * Tách khỏi IssuerPortalPage để test bằng vitest (không cần trình duyệt / blockchain).
 */

/** Giới hạn upload của backend (`max_upload_mb` mặc định trong backend/app/config.py). */
export const MAX_UPLOAD_MB = 10;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
/** Tên NFT = "<tên văn bằng> — <số hiệu>" tối đa 200 ký tự (lược đồ metadata), số hiệu tối đa 64. */
export const TITLE_MAX_LENGTH = 120;
export const TEXT_MAX_LENGTH = 120;
/** Lý do thu hồi lưu on-chain — ngắn gọn để đỡ phí gas. */
export const REASON_MAX_LENGTH = 200;
/** Khoảng năm tốt nghiệp hợp lệ theo lược đồ metadata (program.graduationYear). */
const MIN_YEAR = 1950;
const MAX_YEAR = 2100;

export const TRANSCRIPT_MIME_TYPES = ["application/pdf"] as const;

/** Enum CredentialType của hợp đồng → tên loại trong metadata. */
export const METADATA_TYPE: Record<CredentialType, MetadataCredentialType> = {
  [CredentialType.Degree]: "Degree",
  [CredentialType.Certificate]: "Certificate",
  [CredentialType.WorkExperience]: "WorkExperience",
};

const ISSUER_KIND: Record<IssuerType, "Education" | "Enterprise"> = {
  [IssuerType.Education]: "Education",
  [IssuerType.Enterprise]: "Enterprise",
};

/** Dữ liệu form phát hành đúng như người dùng nhập (chuỗi thô, chưa chuẩn hóa). */
export interface IssueDraft {
  holderAddress: string;
  holderName: string;
  citizenId: string;
  credentialType: CredentialType;
  title: string;
  credentialNo: string;
  /** YYYY-MM-DD */
  issueDate: string;
  /** YYYY-MM-DD; "" = vô thời hạn */
  expiryDate: string;
  // Bằng tốt nghiệp
  institution: string;
  major: string;
  degreeLevel: string;
  graduationYear: string;
  /** "" = không đưa GPA lên chain (gpaHash = 0x00…00) */
  gpa: string;
  gpaScale: 4 | 10;
  // Xác nhận kinh nghiệm làm việc
  position: string;
  department: string;
  startDate: string;
  endDate: string;
  documentFile: File | null;
  transcriptFile: File | null;
}

export type DraftErrors = Partial<Record<keyof IssueDraft, string>>;

/** Định dạng en-CA cho ra YYYY-MM-DD — đúng giá trị của <input type="date">. */
const VN_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD. */
export function todayInVietnam(now: Date = new Date()): string {
  return VN_DATE.format(now);
}

/** Form trống cho một đơn vị: chọn sẵn loại được phép đầu tiên, ngày cấp hôm nay, tên trường = tên đơn vị. */
export function emptyDraft(issuer: Pick<Issuer, "name" | "issuerType">, today: string = todayInVietnam()): IssueDraft {
  return {
    holderAddress: "",
    holderName: "",
    citizenId: "",
    credentialType: ALLOWED_CREDENTIAL_TYPES[issuer.issuerType][0],
    title: "",
    credentialNo: "",
    issueDate: today,
    expiryDate: "",
    institution: issuer.issuerType === IssuerType.Education ? issuer.name : "",
    major: "",
    degreeLevel: "",
    graduationYear: today.slice(0, 4),
    gpa: "",
    gpaScale: 4,
    position: "",
    department: "",
    startDate: "",
    endDate: "",
    documentFile: null,
    transcriptFile: null,
  };
}

/** "3,45" | "3.45" → 3.45 · "" → null · không phải số → NaN */
export function parseGpa(raw: string): number | null {
  const value = raw.trim().replace(",", ".");
  if (!value) return null;
  return /^\d+(\.\d+)?$/.test(value) ? Number(value) : Number.NaN;
}

/** Loại chứng chỉ có kèm bảng điểm (mã hóa) hay không. */
export function acceptsTranscript(type: CredentialType): boolean {
  return type !== CredentialType.WorkExperience;
}

/**
 * Kiểm tra form trước khi băm/upload/ký. Trả về lỗi tiếng Việt theo từng trường (rỗng = hợp lệ).
 * Số hiệu trùng được kiểm tra riêng bằng isCredentialNoUsed() vì cần gọi hợp đồng.
 */
export function validateDraft(draft: IssueDraft, ctx: { issuerType: IssuerType; today: string }): DraftErrors {
  const { issuerType, today } = ctx;
  const errors: DraftErrors = {};

  const holder = draft.holderAddress.trim();
  if (!holder) errors.holderAddress = "Nhập địa chỉ ví của người nhận";
  else if (!isAddress(holder)) {
    errors.holderAddress = "Địa chỉ ví không hợp lệ (0x + 40 ký tự hex; có chữ hoa thì phải đúng checksum)";
  } else if (getAddress(holder) === ZeroAddress) errors.holderAddress = "Không dùng địa chỉ 0x000…000";

  errors.holderName = textError(draft.holderName, "họ tên người nhận");
  try {
    normalizeCitizenId(draft.citizenId);
  } catch (err) {
    errors.citizenId = (err as Error).message;
  }

  if (!ALLOWED_CREDENTIAL_TYPES[issuerType].includes(draft.credentialType)) {
    errors.credentialType = "Đơn vị của bạn không được cấp loại chứng chỉ này";
  }
  errors.title = textError(draft.title, "tên văn bằng / chứng chỉ", TITLE_MAX_LENGTH);
  errors.credentialNo = credentialNoError(normalizeCredentialNo(draft.credentialNo)) ?? undefined;

  if (!isValidDate(draft.issueDate)) errors.issueDate = "Chọn ngày cấp";
  else if (draft.issueDate > today) errors.issueDate = "Ngày cấp không được ở tương lai";
  if (draft.expiryDate) {
    if (!isValidDate(draft.expiryDate)) errors.expiryDate = "Ngày hết hạn không hợp lệ";
    else if (draft.expiryDate <= today) errors.expiryDate = "Ngày hết hạn phải sau hôm nay";
  }

  if (draft.credentialType === CredentialType.Degree) {
    errors.institution = textError(draft.institution, "tên trường");
    errors.major = textError(draft.major, "ngành học");
    errors.degreeLevel = optionalTextError(draft.degreeLevel);
    const yearText = draft.graduationYear.trim();
    const year = Number(yearText);
    if (!/^\d{4}$/.test(yearText) || year < MIN_YEAR || year > MAX_YEAR) {
      errors.graduationYear = `Năm tốt nghiệp từ ${MIN_YEAR} đến ${MAX_YEAR}`;
    } else if (isValidDate(draft.issueDate) && year > Number(draft.issueDate.slice(0, 4))) {
      errors.graduationYear = "Năm tốt nghiệp không được sau năm cấp bằng";
    }
    const gpa = parseGpa(draft.gpa);
    if (gpa !== null && Number.isNaN(gpa)) errors.gpa = "GPA phải là số, VD 3.45 hoặc 3,45";
    else if (gpa !== null) {
      try {
        formatGpa(gpa, draft.gpaScale);
      } catch (err) {
        errors.gpa = (err as Error).message;
      }
    }
  }

  if (draft.credentialType === CredentialType.WorkExperience) {
    errors.position = textError(draft.position, "vị trí công việc");
    errors.department = optionalTextError(draft.department);
    if (!isValidDate(draft.startDate)) errors.startDate = "Chọn ngày bắt đầu";
    else if (draft.startDate > today) errors.startDate = "Ngày bắt đầu không được ở tương lai";
    if (draft.endDate) {
      if (!isValidDate(draft.endDate)) errors.endDate = "Ngày kết thúc không hợp lệ";
      else if (isValidDate(draft.startDate) && draft.endDate < draft.startDate) {
        errors.endDate = "Ngày kết thúc phải sau ngày bắt đầu";
      }
    }
  }

  errors.documentFile = fileError(draft.documentFile, DOCUMENT_MIME_TYPES, "PDF, PNG hoặc JPG", "Chọn file bằng / chứng chỉ gốc");
  if (acceptsTranscript(draft.credentialType)) {
    errors.transcriptFile = fileError(draft.transcriptFile, TRANSCRIPT_MIME_TYPES, "PDF", null);
  }

  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as DraftErrors;
}

/**
 * Link Verifier công khai của chứng chỉ — định dạng link chia sẻ (lib/share.ts) nhưng KHÔNG có phần bí mật
 * #s/#k. Đưa vào metadata (external_url) nên ai mở NFT trong ví cũng tới thẳng trang xác thực.
 */
export function verifierUrl(origin: string, credentialNo: string, holder?: string): string {
  const url = new URL("/verify", origin);
  url.searchParams.set("no", credentialNo);
  if (holder) url.searchParams.set("holder", holder);
  return url.toString();
}

/** Form đã qua validateDraft() → tham số của prepareIssuance(). */
export function toIssuanceForm(draft: IssueDraft, issuer: Issuer, origin: string): IssuanceForm {
  if (!draft.documentFile) throw new Error("Chọn file bằng / chứng chỉ gốc");
  const type = draft.credentialType;
  const holderAddress = getAddress(draft.holderAddress.trim());
  const credentialNo = normalizeCredentialNo(draft.credentialNo);
  const gpa = type === CredentialType.Degree ? parseGpa(draft.gpa) : null;

  return {
    holderAddress,
    holderName: draft.holderName.trim(),
    citizenId: draft.citizenId,
    credentialNo,
    type: METADATA_TYPE[type],
    title: draft.title.trim(),
    issuer: {
      name: issuer.name,
      address: issuer.account,
      type: ISSUER_KIND[issuer.issuerType],
      website: issuer.website || undefined,
    },
    issueDate: draft.issueDate,
    expiryDate: draft.expiryDate || null,
    gpa: gpa === null ? null : { value: gpa, scale: draft.gpaScale },
    program:
      type === CredentialType.Degree
        ? {
            institution: draft.institution.trim(),
            major: draft.major.trim(),
            degreeLevel: draft.degreeLevel.trim() || undefined,
            graduationYear: Number(draft.graduationYear.trim()),
          }
        : undefined,
    employment:
      type === CredentialType.WorkExperience
        ? {
            position: draft.position.trim(),
            department: draft.department.trim() || undefined,
            startDate: draft.startDate,
            endDate: draft.endDate || null,
          }
        : undefined,
    documentFile: draft.documentFile,
    transcriptFile: acceptsTranscript(type) ? draft.transcriptFile : null,
    externalUrl: verifierUrl(origin, credentialNo, holderAddress),
  };
}

const REGISTRY_INTERFACE = new Interface(registryAbi as InterfaceAbi);

interface LogLike {
  address: string;
  topics: ReadonlyArray<string>;
  data: string;
}

/**
 * credentialId (= tokenId của SBT) trong event CredentialIssued của biên nhận giao dịch.
 * null nếu không thấy (VD biên nhận không phải của issueCredential).
 */
export function credentialIdFromReceipt(receipt: { logs: ReadonlyArray<LogLike> }, registryAddress?: string): bigint | null {
  for (const log of receipt.logs) {
    if (registryAddress && log.address.toLowerCase() !== registryAddress.toLowerCase()) continue;
    try {
      const parsed = REGISTRY_INTERFACE.parseLog({ topics: [...log.topics], data: log.data });
      if (parsed?.name === "CredentialIssued") return parsed.args.credentialId as bigint;
    } catch {
      // log không giải mã được theo ABI CredentialRegistry → bỏ qua
    }
  }
  return null;
}

/** Nội dung mã QR / file JSON của gói bí mật — sinh viên nhập lại ở Portfolio (dán, tải file hoặc quét QR). */
export function secretBundleJson(secret: SecretBundle, pretty = false): string {
  return pretty ? JSON.stringify(secret, null, 2) : JSON.stringify(secret);
}

/** Tên file tải về: chỉ giữ chữ không dấu, số, ".", "_", "-". */
export function secretBundleFileName(credentialNo: string): string {
  const safe = credentialNo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `goi-bi-mat-${safe || "chung-chi"}.json`;
}

/** Lỗi của lý do thu hồi (null = hợp lệ). */
export function revocationReasonError(reason: string): string | null {
  const value = reason.trim();
  if (!value) return "Nhập lý do thu hồi";
  if (value.length > REASON_MAX_LENGTH) return `Lý do tối đa ${REASON_MAX_LENGTH} ký tự`;
  return null;
}

function textError(value: string, label: string, max = TEXT_MAX_LENGTH): string | undefined {
  const text = value.trim();
  if (!text) return `Nhập ${label}`;
  if (text.length > max) return `Tối đa ${max} ký tự`;
  return undefined;
}

function optionalTextError(value: string): string | undefined {
  return value.trim().length > TEXT_MAX_LENGTH ? `Tối đa ${TEXT_MAX_LENGTH} ký tự` : undefined;
}

/** YYYY-MM-DD và là ngày có thật (loại 2026-02-30). */
function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function fileError(
  file: File | null,
  types: readonly string[],
  typeLabel: string,
  missingMessage: string | null,
): string | undefined {
  if (!file) return missingMessage ?? undefined;
  if (!types.includes(file.type)) return `File phải là ${typeLabel}`;
  if (file.size === 0) return "File rỗng";
  if (file.size > MAX_UPLOAD_BYTES) return `File tối đa ${MAX_UPLOAD_MB} MB`;
  return undefined;
}
