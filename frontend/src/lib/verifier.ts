import { credentialNoError, formatDate, formatDateTime, normalizeCredentialNo } from "./format";
import { parseShareLink, type ShareParams } from "./share";
import { CredentialStatus, type Issuer, type VerificationResult } from "./types";

/*
 * Logic thuần của Verifier Tool — Tiêu chí 2 · Phụ trách: Hương
 * Tách khỏi VerifierPage để test được bằng vitest (không cần trình duyệt / blockchain).
 */

export type ShareLinkParser = (url: string) => ShareParams;

/**
 * Đọc link chia sẻ bằng parseShareLink() (lib/share.ts) và chuẩn hóa số hiệu.
 * Trả null nếu không đọc được (link sai định dạng hoặc lib/share.ts chưa hiện thực) — Verifier vẫn chạy
 * bình thường với ô nhập tay.
 */
export function readShareParams(url: string, parse: ShareLinkParser = parseShareLink): ShareParams | null {
  try {
    const params = parse(url);
    const credentialNo = params.credentialNo ? normalizeCredentialNo(params.credentialNo) : null;
    return { ...params, credentialNo: credentialNo || null };
  } catch {
    return null;
  }
}

export type ScanTarget =
  | { kind: "link"; params: ShareParams & { credentialNo: string } }
  | { kind: "credentialNo"; credentialNo: string }
  | { kind: "invalid"; message: string };

/**
 * Phân loại nội dung mã QR quét được:
 *  - link chia sẻ VeriCred (http/https…/verify?no=…#s=…&k=…) → lấy số hiệu, ví ứng viên, salt, khóa;
 *  - chuỗi số hiệu trần (VD in trên bằng giấy) → chuẩn hóa;
 *  - gói bí mật JSON (dành cho sinh viên) / nội dung lạ → báo lỗi dễ hiểu.
 */
export function classifyScannedText(text: string, parse: ShareLinkParser = parseShareLink): ScanTarget {
  const raw = text.trim();
  if (!raw) return { kind: "invalid", message: "Mã QR không có nội dung." };

  if (/^https?:\/\//i.test(raw)) {
    const params = readShareParams(raw, parse);
    if (params?.credentialNo) return { kind: "link", params: { ...params, credentialNo: params.credentialNo } };
    return { kind: "invalid", message: "Mã QR là một đường link nhưng không phải link chia sẻ VeriCred hợp lệ." };
  }

  if (raw.startsWith("{")) {
    return {
      kind: "invalid",
      message: "Đây là “gói bí mật” dành cho sinh viên (nhập ở trang Portfolio), không dùng để xác thực ở đây.",
    };
  }

  const credentialNo = normalizeCredentialNo(raw);
  const error = credentialNoError(credentialNo);
  if (error) return { kind: "invalid", message: `Mã QR không chứa số hiệu hợp lệ: ${error.toLowerCase()}.` };
  return { kind: "credentialNo", credentialNo };
}

export interface LinkContext {
  /** Ví ứng viên khai trong link (?holder=) — dùng cho checkOwnership */
  holder: string | null;
  /** Salt để đối chiếu CCCD/GPA (#s=) */
  salt: string | null;
  /** Khóa giải mã bảng điểm (#k=) */
  transcriptKey: string | null;
}

const EMPTY_LINK_CONTEXT: LinkContext = { holder: null, salt: null, transcriptKey: null };

/**
 * Ví ứng viên / salt / khóa từ link chỉ áp dụng cho ĐÚNG số hiệu trong link.
 * Nhà tuyển dụng gõ số hiệu khác → không dùng bí mật của chứng chỉ kia.
 */
export function linkContextFor(credentialNo: string, params: ShareParams | null): LinkContext {
  if (!params?.credentialNo || params.credentialNo !== normalizeCredentialNo(credentialNo)) return EMPTY_LINK_CONTEXT;
  return {
    holder: params.holder?.trim() || null,
    salt: params.salt || null,
    transcriptKey: params.transcriptKey || null,
  };
}

export type VerdictTone = "ok" | "warn" | "error";

export interface Verdict {
  tone: VerdictTone;
  /** Chữ lớn trên khối kết quả */
  title: string;
  /** Các dòng giải thích bên dưới */
  lines: string[];
}

/** Kết quả verifyCredential() → khối kết quả lớn, rõ ràng cho nhà tuyển dụng. */
export function describeVerification(result: VerificationResult, credentialNo: string): Verdict {
  const c = result.credential;
  switch (result.status) {
    case CredentialStatus.Valid:
      return {
        tone: "ok",
        title: "HỢP LỆ",
        lines: [
          "Chứng chỉ có trên blockchain, chưa bị thu hồi và còn hiệu lực.",
          c && c.expiresAt > 0 ? `Có hiệu lực đến ${formatDate(c.expiresAt)}.` : "Văn bằng không có thời hạn.",
        ],
      };
    case CredentialStatus.Revoked:
      return {
        tone: "error",
        title: "ĐÃ THU HỒI",
        lines: [
          `Lý do: ${c?.revocationReason || "(không ghi lý do)"}`,
          `Thu hồi lúc ${formatDateTime(c?.revokedAt ?? 0)}.`,
        ],
      };
    case CredentialStatus.Expired:
      return {
        tone: "warn",
        title: "HẾT HẠN",
        lines: [`Chứng chỉ đã hết hiệu lực từ ${formatDate(c?.expiresAt ?? 0)}.`],
      };
    default:
      return {
        tone: "error",
        title: "KHÔNG TỒN TẠI",
        lines: [
          `Không có chứng chỉ nào mang số hiệu “${credentialNo}” trên blockchain.`,
          "Hãy kiểm tra lại số hiệu — nếu đúng số hiệu ứng viên cung cấp thì đây có thể là bằng giả.",
        ],
      };
  }
}

/** Cảnh báo về đơn vị cấp (null = đơn vị đang được định danh, không cần cảnh báo). */
export function issuerWarning(issuer: Issuer, trusted: boolean): string | null {
  if (issuer.registeredAt === 0) {
    return "Ví phát hành chứng chỉ này chưa từng được định danh là đơn vị phát hành.";
  }
  if (!trusted) {
    return (
      `Đơn vị cấp “${issuer.name}” hiện đã bị gỡ quyền phát hành. Chứng chỉ cấp trước thời điểm đó vẫn giữ ` +
      "nguyên trạng thái trên blockchain, nhưng nên liên hệ đơn vị để xác minh thêm."
    );
  }
  return null;
}

/** Lỗi khi bật camera quét QR → câu tiếng Việt. */
export function cameraErrorMessage(err: unknown, secureContext = true): string {
  if (!secureContext) {
    return "Trình duyệt chỉ cho dùng camera trên trang HTTPS hoặc localhost. Hãy nhập số hiệu bằng tay hoặc chọn ảnh mã QR.";
  }
  const e = err as { name?: unknown; message?: unknown } | null;
  const text = `${String(e?.name ?? "")} ${String(e?.message ?? err ?? "")}`;
  if (/NotAllowed|Permission|denied/i.test(text)) {
    return "Bạn đã chặn quyền dùng camera. Cho phép camera trong cài đặt trình duyệt rồi thử lại.";
  }
  if (/NotFound|not found|no camera|Requested device/i.test(text)) {
    return "Không tìm thấy camera trên thiết bị. Hãy nhập số hiệu bằng tay hoặc chọn ảnh mã QR.";
  }
  if (/NotReadable|Could not start|in use/i.test(text)) {
    return "Camera đang được ứng dụng khác sử dụng. Đóng ứng dụng đó rồi thử lại.";
  }
  return "Không bật được camera để quét QR. Hãy nhập số hiệu bằng tay hoặc chọn ảnh mã QR.";
}
