import TodoChecklist from "../components/TodoChecklist";

/**
 * Trang quản trị: định danh ví nào là "Cơ sở giáo dục" / "Doanh nghiệp" (ràng buộc Access Control).
 * Hợp đồng: CredentialRegistry.addIssuer / removeIssuer / getIssuerAccounts / getIssuer.
 */
export default function AdminPage() {
  return (
    <>
      <h1>Quản trị đơn vị phát hành</h1>
      <p className="lead">
        Chỉ ví quản trị (DEFAULT_ADMIN_ROLE — ví đã deploy hợp đồng) mới thêm/gỡ được trường học và doanh nghiệp tin
        cậy.
      </p>

      <TodoChecklist
        items={[
          { owner: "Bằng", task: "Kết nối ví (useWallet() trong lib/wallet.ts); kiểm tra hasRole(DEFAULT_ADMIN_ROLE) — không phải admin thì chỉ cho xem danh sách." },
          { owner: "Bằng", task: "Form thêm issuer: địa chỉ ví, tên đơn vị, loại (Cơ sở giáo dục / Doanh nghiệp), website → addIssuer()." },
          { owner: "Bằng", task: "Bảng issuer: getIssuerAccounts() + getIssuer() → tên, loại, trạng thái, ngày đăng ký; nút “Gỡ quyền” → removeIssuer()." },
          { owner: "Bằng", task: "Hiển thị lỗi custom error dễ hiểu (IssuerAlreadyActive, IssuerNotActive, AccessControlUnauthorizedAccount)." },
        ]}
      />
    </>
  );
}
