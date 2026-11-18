import TodoChecklist from "../components/TodoChecklist";

/**
 * User Portfolio (Tiêu chí 2): người học xem các bằng cấp mình đang sở hữu.
 * Hợp đồng: getCredentialsByHolder(address) → getCredential(id) + getCredentialStatus(id).
 */
export default function PortfolioPage() {
  return (
    <>
      <h1>User Portfolio</h1>
      <p className="lead">
        Kho chứng chỉ cá nhân: mọi bằng cấp gắn với ví của bạn dưới dạng Soulbound Token — không ai chuyển đi hay làm giả
        được.
      </p>

      <TodoChecklist
        items={[
          { owner: "Hương", task: "Kết nối ví → getCredentialsByHolder() → thẻ chứng chỉ: tên, loại, đơn vị cấp, ngày cấp, trạng thái (badge màu theo CREDENTIAL_STATUS_LABEL)." },
          { owner: "Hương", task: "Chi tiết chứng chỉ: metadata từ IPFS, link xem file bằng gốc (ipfsUrl(documentCID)), lý do nếu đã thu hồi." },
          { owner: "Hương", task: "Nhập “Gói bí mật” (dán JSON / tải file / quét QR) → lưu localStorage theo số hiệu (bọc try/catch)." },
          { owner: "Hương", task: "Tạo link + QR chia sẻ cho nhà tuyển dụng (lib/share.ts, qrcode.react); tùy chọn kèm/không kèm salt & khóa bảng điểm." },
          { owner: "Bảo", done: true, task: "Nút “Xem bảng điểm”: tải transcriptCID từ IPFS và giải mã bằng khóa trong gói bí mật — <TranscriptViewer>." },
          { owner: "Vũ", done: true, task: "Hướng dẫn “Thêm NFT vào MetaMask” (địa chỉ CredentialSBT + tokenId) và kiểm tra hiển thị metadata/ảnh — <ImportSbtGuide>." },
        ]}
      />
    </>
  );
}
