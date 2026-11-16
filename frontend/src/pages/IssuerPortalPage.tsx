import TodoChecklist from "../components/TodoChecklist";

/**
 * Issuer Portal (Tiêu chí 2): trường học/doanh nghiệp nhập thông tin và “Ký xác nhận” để phát hành.
 * Luồng: form → băm CCCD/GPA + mã hóa bảng điểm (lib/crypto) → upload IPFS (lib/ipfs)
 *        → metadata JSON (lib/metadata) → MetaMask ký issueCredential() → hiển thị gói bí mật.
 */
export default function IssuerPortalPage() {
  return (
    <>
      <h1>Issuer Portal</h1>
      <p className="lead">
        Dành cho trường học / doanh nghiệp đã được định danh. Mỗi chứng chỉ phát hành sẽ được ghi lên blockchain và mint
        thành Soulbound Token vào ví người nhận.
      </p>

      <TodoChecklist
        items={[
          { owner: "Hương", task: "Kết nối ví issuer; isTrustedIssuer() + getIssuer() → hiển thị tên đơn vị và các loại chứng chỉ được phép (ALLOWED_CREDENTIAL_TYPES)." },
          { owner: "Hương", task: "Form: ví người nhận, họ tên, CCCD, loại, tên văn bằng, số hiệu, ngành, năm tốt nghiệp, GPA (bằng tốt nghiệp), ngày hết hạn (tùy chọn), file bằng (PDF/ảnh), file bảng điểm (PDF)." },
          { owner: "Hương", task: "Validate: địa chỉ ví hợp lệ (ethers.isAddress), số hiệu chưa dùng (isCredentialNoUsed), chuẩn hóa số hiệu (trim + viết hoa)." },
          { owner: "Bảo", done: true, task: "Sinh salt, băm CCCD/GPA, SHA-256 file bằng, mã hóa bảng điểm AES-GCM (lib/crypto.ts)." },
          { owner: "Bảo", done: true, task: "Upload file bằng + bảng điểm đã mã hóa + metadata JSON qua backend → nhận CID (lib/ipfs.ts, lib/metadata.ts) — gọi prepareIssuance() trong lib/issuance.ts." },
          { owner: "Hương", task: "Nút “Ký xác nhận” → MetaMask → issueCredential(req); hiển thị tiến trình, tx hash, credentialId, link Etherscan." },
          { owner: "Hương", task: "Sau khi phát hành: hiển thị “Gói bí mật” (salt + khóa bảng điểm) dạng QR + nút tải JSON để giao cho sinh viên." },
          { owner: "Hương", task: "Tab “Đã phát hành”: getCredentialsByIssuer() + trạng thái; nút “Thu hồi” (nhập lý do) → revokeCredential()." },
        ]}
      />
    </>
  );
}
