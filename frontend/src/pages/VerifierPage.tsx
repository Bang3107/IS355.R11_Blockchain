import TodoChecklist from "../components/TodoChecklist";

/**
 * Verifier Tool (Tiêu chí 2 + 3 + 4): nhà tuyển dụng nhập/quét mã chứng chỉ → Hợp lệ / Không hợp lệ.
 * Chỉ dùng lời gọi view qua RPC chỉ-đọc (getRegistry() không truyền signer) → không cần ví, không tốn gas.
 */
export default function VerifierPage() {
  return (
    <>
      <h1>Verifier Tool</h1>
      <p className="lead">
        Nhập số hiệu chứng chỉ ứng viên cung cấp (hoặc quét QR) để xác thực tức thì trên blockchain — không cần liên hệ
        trường/công ty cũ.
      </p>

      <TodoChecklist
        items={[
          { owner: "Hương", task: "Ô nhập số hiệu + nút quét QR bằng camera (html5-qrcode); tự điền từ link chia sẻ (parseShareLink)." },
          { owner: "Hương", task: "verifyCredential(no) → kết quả lớn, rõ: Hợp lệ / Đã thu hồi (kèm lý do) / Hết hạn / Không tồn tại." },
          { owner: "Hương", task: "Thông tin đơn vị cấp: getIssuer() + isTrustedIssuer() — cảnh báo nếu đơn vị đã bị gỡ quyền." },
          { owner: "Vũ", done: true, task: "checkOwnership(ví ứng viên, tokenId) trên CredentialSBT → “Ví ứng viên đang nắm giữ SBT của bằng này” — <SbtOwnershipCheck>." },
          { owner: "Bảo", done: true, task: "Retrieve: tải file bằng gốc từ IPFS theo documentCID, tính SHA-256 so với documentHash on-chain — <DocumentIntegrityCheck>." },
          { owner: "Bảo", done: true, task: "Kéo-thả file PDF ứng viên gửi qua email → so SHA-256 với documentHash (phát hiện file bị sửa) — <DocumentIntegrityCheck>." },
          { owner: "Hương", task: "Có salt trong link: nhập CCCD/GPA ứng viên khai → so khớp citizenIdHash/gpaHash; có khóa: giải mã & xem bảng điểm." },
        ]}
      />
    </>
  );
}
