# 06 · Kịch bản demo

Đề bài: *“Giả lập kịch bản một sinh viên tốt nghiệp, nhận bằng trên ví MetaMask, sau đó gửi mã bằng cấp đó cho một công ty để xác thực trong quá trình phỏng vấn.”*

Thời lượng mục tiêu: **10 phút** · Mạng: **Sepolia** (dự phòng: Hardhat local + video quay sẵn).

## 1. Vai diễn & chuẩn bị

| Vai | Ví | Người điều khiển | Trình duyệt |
| --- | --- | --- | --- |
| Quản trị hệ thống | Ví deploy (admin) | Bằng | Profile Chrome 1 |
| Trường ĐH Công nghệ Thông tin | Ví “UIT” | Hương | Profile Chrome 2 |
| Công ty ABC (doanh nghiệp cấp xác nhận kinh nghiệm) | Ví “ABC” | Vũ | Profile Chrome 3 |
| Sinh viên Nguyễn Văn A | Ví “Sinh viên” | Bảo | Điện thoại (MetaMask mobile) hoặc Profile 4 |
| Nhà tuyển dụng công ty XYZ | Không cần ví | Bằng | Cửa sổ ẩn danh / điện thoại |

Checklist trước buổi demo:

- [ ] Mỗi ví có ≥ 0,02 Sepolia ETH (trừ nhà tuyển dụng).
- [ ] Hợp đồng trên Sepolia đã verify; mở sẵn tab Etherscan của `CredentialRegistry`.
- [ ] `frontend/.env.local` trỏ Sepolia; backend chạy với `PINATA_JWT` hợp lệ.
- [ ] File mẫu **dữ liệu giả**: `bang-tot-nghiep.pdf`, `bang-diem.pdf`, `xac-nhan-kinh-nghiem.pdf`; thêm 1 bản `bang-tot-nghiep-da-sua.pdf` (sửa 1 chữ) để demo phát hiện giả mạo.
- [ ] Số hiệu demo chưa từng dùng trên Sepolia (VD `UIT-2026-HTTT-DEMO01`).
- [ ] Video quay sẵn toàn bộ kịch bản (phòng mất mạng / RPC lỗi).

## 2. Kịch bản chính

| # | Cảnh | Thao tác | Kết quả mong đợi | Tiêu chí |
| --- | --- | --- | --- | --- |
| 1 | Giới thiệu (30 giây) | Nêu bài toán background check thủ công: chậm, tốn kém, dễ làm giả | — | Báo cáo |
| 2 | Định danh trường | Admin mở trang Quản trị → thêm ví UIT, loại *Cơ sở giáo dục* | Giao dịch thành công, UIT xuất hiện trong danh sách | TC1 phân quyền |
| 3 | Ví lạ không phát hành được | Ví Sinh viên thử mở Issuer Portal và phát hành | Báo “Ví chưa được định danh là đơn vị phát hành” (`NotTrustedIssuer`) | TC1 phân quyền |
| 4 | Phát hành bằng | UIT nhập: ví sinh viên, họ tên, CCCD, ngành HTTT, năm 2026, GPA 3.45/4, số hiệu, chọn PDF bằng + bảng điểm → **Ký xác nhận** | Tiến trình: băm & mã hóa → upload IPFS (hiện CID) → MetaMask ký → tx thành công + gói bí mật (QR) | TC1, TC2, TC3 |
| 5 | Chỉ ra dữ liệu on-chain đã băm | Mở giao dịch trên Etherscan → tab *Logs* / *Input data* | Chỉ thấy hash CCCD/GPA, không thấy số CCCD | TC2 mã hóa |
| 6 | Trùng số hiệu | UIT phát hành lại đúng số hiệu đó | Báo “Số hiệu đã tồn tại” (`CredentialNoAlreadyUsed`) | TC1 duy nhất |
| 7 | Sinh viên nhận bằng | Sinh viên mở MetaMask → tab NFT (Thêm NFT: địa chỉ SBT + tokenId) | Thấy NFT “VeriCred Credential” có tên bằng, ảnh, thuộc tính | TC4 |
| 8 | Không chuyển nhượng được | Sinh viên thử *Send* NFT sang ví khác | Giao dịch bị từ chối (`SoulboundTransferBlocked`) | TC4 soulbound |
| 9 | User Portfolio | Sinh viên mở Portfolio → nhập gói bí mật → tạo QR chia sẻ | Danh sách bằng + trạng thái “Hợp lệ” + QR | TC2 |
| 10 | Phỏng vấn: xác thực | Nhà tuyển dụng (không ví) quét QR bằng điện thoại | Verifier: **HỢP LỆ**, đơn vị cấp UIT, ngày cấp, ví ứng viên đang nắm giữ SBT | TC2, TC4 `checkOwnership` |
| 11 | Đối chiếu danh tính | Nhà tuyển dụng nhập số CCCD trên căn cước ứng viên | “CCCD khớp” (sai 1 số → “Không khớp”) | TC2 mã hóa |
| 12 | Retrieve file gốc | Bấm “Tải bằng gốc từ IPFS” | Mở PDF; “Hash khớp với blockchain” | TC3 |
| 13 | Phát hiện bằng bị sửa | Kéo-thả `bang-tot-nghiep-da-sua.pdf` | “Hash KHÔNG khớp — file đã bị chỉnh sửa” | TC3 |
| 14 | Xem bảng điểm | Bấm “Xem bảng điểm” (khóa từ link) | Giải mã và hiển thị bảng điểm | TC3 |
| 15 | Kinh nghiệm làm việc | Admin định danh Công ty ABC (*Doanh nghiệp*) → ABC cấp *Xác nhận kinh nghiệm* cho sinh viên | Portfolio có 2 chứng chỉ | TC1 |
| 16 | Doanh nghiệp không cấp bằng ĐH | ABC thử phát hành loại *Bằng tốt nghiệp* | Bị chặn (`CredentialTypeNotAllowed`) | TC1 phân quyền |
| 17 | Thu hồi | UIT thu hồi bằng với lý do “Sai thông tin ngành học” → nhà tuyển dụng tải lại Verifier | **ĐÃ THU HỒI** + lý do + thời điểm | TC1 |
| 18 | Kết (1 phút) | So sánh: truyền thống mất nhiều ngày & chi phí ↔ VeriCred vài giây, miễn phí cho nhà tuyển dụng | Bảng từ [docs/07](07-phan-tich-chi-phi.md) | Báo cáo |

## 3. Câu hỏi có thể gặp & ý trả lời

| Câu hỏi | Ý trả lời |
| --- | --- |
| Nếu sinh viên mất ví? | SBT không chuyển được nên không “lấy lại” được; trường thu hồi bằng cũ và phát hành lại cho ví mới (số hiệu mới hoặc hậu tố `-R1`) |
| Ai đảm bảo issuer là trường thật? | Admin xác minh ngoài chuỗi trước khi `addIssuer`; Verifier hiển thị tên + website issuer để đối chiếu |
| Tại sao không lưu file lên blockchain? | Rất đắt; blockchain chỉ lưu CID + hash, IPFS lưu file, hash đảm bảo toàn vẹn |
| Dữ liệu cá nhân có bị lộ? | CCCD/GPA chỉ lưu hash có salt; bảng điểm mã hóa; xem [docs/04](04-ipfs-va-bao-mat-du-lieu.md) §8 |
| Chi phí ai trả? | Trường trả gas khi phát hành (~0,72 triệu gas/bằng); nhà tuyển dụng xác thực miễn phí |
| Tại sao Sepolia mà không mainnet? | Đồ án dùng testnet; thực tế triển khai trên L2 để phí phát hành còn vài cent |
