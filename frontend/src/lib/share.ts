/*
 * Link / QR chia sẻ chứng chỉ cho nhà tuyển dụng — Tiêu chí 2 · Phụ trách: Hương (phối hợp Bảo)
 *
 * Định dạng:  {origin}/verify?no=<credentialNo>&holder=<địa chỉ ví>#s=<salt>&k=<transcriptKey>
 *  - Phần query (no, holder) là thông tin công khai.
 *  - Phần fragment (#s, #k) là bí mật: trình duyệt KHÔNG gửi fragment lên server, nên salt/khóa
 *    chỉ đi từ ứng viên → nhà tuyển dụng. Thiếu fragment thì Verifier vẫn xác thực được bằng,
 *    chỉ không đối chiếu được CCCD/GPA và không mở được bảng điểm.
 *
 * Portfolio tạo link bằng buildShareLink(); Verifier đọc lại bằng parseShareLink() (qua readShareParams
 * trong lib/verifier.ts, khi trang được mở từ link hoặc khi quét QR).
 */

/** Đường dẫn trang Verifier Tool (route `verify` trong App.tsx). */
export const SHARE_PATH = "/verify";

/** "Gói bí mật" trường giao cho sinh viên sau khi phát hành (QR hoặc file JSON). */
export interface SecretBundle {
  version: 1;
  credentialNo: string;
  /** Salt 32 byte (hex 0x…) dùng để băm CCCD/GPA */
  salt: string;
  /** Khóa AES-GCM của bảng điểm (base64url) — không có nếu chứng chỉ không kèm bảng điểm */
  transcriptKey?: string;
}

/** Phần bí mật gắn vào link: ứng viên chọn kèm salt và/hoặc khóa bảng điểm. Truyền thẳng SecretBundle cũng được. */
export interface ShareSecrets {
  salt?: string | null;
  transcriptKey?: string | null;
}

export interface ShareParams {
  credentialNo: string | null;
  holder: string | null;
  salt: string | null;
  transcriptKey: string | null;
}

/**
 * Tạo link chia sẻ theo định dạng ở trên (URL + URLSearchParams tự encode từng tham số).
 * Không truyền `secret` (hoặc salt/khóa rỗng) → link chỉ có phần công khai, không có dấu #.
 * Ném TypeError nếu `origin` không phải URL tuyệt đối (VD "localhost:5173" thiếu http://).
 */
export function buildShareLink(origin: string, credentialNo: string, holder: string, secret?: ShareSecrets): string {
  const url = new URL(SHARE_PATH, origin);
  url.searchParams.set("no", credentialNo.trim());
  if (holder.trim()) url.searchParams.set("holder", holder.trim());

  const fragment = new URLSearchParams();
  const salt = secret?.salt?.trim();
  const transcriptKey = secret?.transcriptKey?.trim();
  if (salt) fragment.set("s", salt);
  if (transcriptKey) fragment.set("k", transcriptKey);
  const hash = fragment.toString();
  if (hash) url.hash = hash;

  return url.toString();
}

/**
 * Đọc tham số từ URL (search + hash) — Verifier gọi khi trang được mở từ link/QR.
 * Tham số thiếu hoặc rỗng → null. Salt/khóa chỉ đọc từ fragment (#), không đọc từ query, để bí mật
 * không bao giờ nằm trong phần được gửi lên server. Ném lỗi nếu `url` không phải URL tuyệt đối
 * (readShareParams bắt lỗi này và để Verifier chạy như khi nhập tay).
 */
export function parseShareLink(url: string): ShareParams {
  const parsed = new URL(url.trim());
  const fragment = new URLSearchParams(parsed.hash.replace(/^#/, ""));
  return {
    credentialNo: nonEmpty(parsed.searchParams.get("no")),
    holder: nonEmpty(parsed.searchParams.get("holder")),
    salt: nonEmpty(fragment.get("s")),
    transcriptKey: nonEmpty(fragment.get("k")),
  };
}

function nonEmpty(value: string | null): string | null {
  const text = value?.trim();
  return text ? text : null;
}
