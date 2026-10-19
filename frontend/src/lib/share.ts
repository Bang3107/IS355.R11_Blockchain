import { todo } from "./todo";

/*
 * Link / QR chia sẻ chứng chỉ cho nhà tuyển dụng — Tiêu chí 2 · Phụ trách: Hương (phối hợp Bảo)
 *
 * Định dạng:  {origin}/verify?no=<credentialNo>&holder=<địa chỉ ví>#s=<salt>&k=<transcriptKey>
 *  - Phần query (no, holder) là thông tin công khai.
 *  - Phần fragment (#s, #k) là bí mật: trình duyệt KHÔNG gửi fragment lên server, nên salt/khóa
 *    chỉ đi từ ứng viên → nhà tuyển dụng. Thiếu fragment thì Verifier vẫn xác thực được bằng,
 *    chỉ không đối chiếu được CCCD/GPA và không mở được bảng điểm.
 */

/** "Gói bí mật" trường giao cho sinh viên sau khi phát hành (QR hoặc file JSON). */
export interface SecretBundle {
  version: 1;
  credentialNo: string;
  /** Salt 32 byte (hex 0x…) dùng để băm CCCD/GPA */
  salt: string;
  /** Khóa AES-GCM của bảng điểm (base64url) — không có nếu chứng chỉ không kèm bảng điểm */
  transcriptKey?: string;
}

export interface ShareParams {
  credentialNo: string | null;
  holder: string | null;
  salt: string | null;
  transcriptKey: string | null;
}

/**
 * TODO(huong): Tạo link chia sẻ theo định dạng ở trên (dùng URL + URLSearchParams, encode đúng).
 * Không truyền `secret` → link chỉ có phần công khai.
 */
export function buildShareLink(origin: string, credentialNo: string, holder: string, secret?: SecretBundle): string {
  return todo("huong", "buildShareLink()", origin, credentialNo, holder, secret);
}

/**
 * TODO(huong): Đọc tham số từ URL (search + hash) — Verifier gọi khi trang được mở từ link/QR.
 */
export function parseShareLink(url: string): ShareParams {
  return todo("huong", "parseShareLink()", url);
}
