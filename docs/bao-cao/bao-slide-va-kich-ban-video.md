# Nội dung slide & kịch bản video có caption — Nguyễn Gia Bảo (Tiêu chí 3 · IPFS)

> Quy chuẩn ([`docs/09`](../09-lo-trinh-hoan-thanh.md) §6): chữ slide **> 18pt** (tiêu đề 32–36pt, nội dung 20–24pt), nền/chữ tương phản rõ; video **2–3 phút**, quay trên bản **online trỏ Sepolia**, **có caption từng bước**, **không để lộ private key / seed phrase / JWT**.

## Phần 1. Nội dung 5 slide

### Slide 1 · Ba loại dữ liệu trên IPFS
- **Tiêu đề:** `IPFS — Lưu nội dung, blockchain chỉ giữ “dấu vân tay”`
- **Bảng (22pt):**

  | Dữ liệu | Công khai? | On-chain lưu |
  | --- | --- | --- |
  | File bằng PDF/ảnh | Công khai | `documentCID` + SHA-256 |
  | Bảng điểm | **Mã hóa AES-GCM-256** | `transcriptCID` |
  | Metadata JSON | Công khai | `metadataCID` (= tokenURI SBT) |

- **Ý phụ (20pt):** Lưu file trên chain quá đắt → chỉ lưu CID + hash. CID là hash nội dung: đổi 1 byte thì CID đổi.

### Slide 2 · Upload & Retrieve
- **Tiêu đề:** `Upload qua backend · Retrieve theo CID trong hợp đồng`
- **Ý chính (22pt):**
  - Upload: Trình duyệt → Backend FastAPI (giữ JWT) → Pinata, `network=public`.
  - Kiểm tra kích thước (413), loại file theo chữ ký đầu file (415).
  - Retrieve: đọc `documentCID` từ hợp đồng → tải qua gateway → **so SHA-256** với `documentHash`.
- **Minh họa:** sơ đồ 3 khối `Trình duyệt → Backend → Pinata/IPFS` + mũi tên `Verifier ← gateway`.

### Slide 3 · RBAC — ai được ghi tài nguyên IPFS
- **Tiêu đề:** `Kiểm soát truy cập theo vai trò — lấy vai trò từ smart contract`
- **Ý chính (22pt):**
  - Ví ký thông điệp có thời gian (`personal_sign`, miễn phí).
  - Backend khôi phục địa chỉ → `isTrustedIssuer()` on-chain.
  - Sai chữ ký / hết 5 phút → **401** · không phải đơn vị phát hành → **403**.
  - Gỡ quyền ở trang Quản trị → mất quyền upload **ngay lập tức**.
- **Minh họa:** ma trận quyền rút gọn (4 vai trò × 4 thao tác: upload, đọc file bằng, đọc bảng điểm, đối chiếu CCCD).

### Slide 4 · Bảo vệ dữ liệu cá nhân
- **Tiêu đề:** `CCCD, GPA, bảng điểm không bao giờ rời trình duyệt ở dạng rõ`
- **Ý chính (22pt):**
  - CCCD/GPA: `keccak256(salt ‖ "CCCD:" ‖ số)`, salt 32 byte ngẫu nhiên mỗi chứng chỉ.
  - Không có salt: phải dò 2²⁵⁶ khả năng → không thể.
  - Bảng điểm: AES-GCM-256, khóa chỉ trong **gói bí mật** của sinh viên.
  - Metadata chặn trường lạ (`additionalProperties: false`).
- **Minh họa:** ảnh Etherscan *Input data* chỉ có hash, không có số CCCD.

### Slide 5 · Kiểm thử & minh chứng
- **Tiêu đề:** `75 test tự động cho Tiêu chí 3`
- **Bảng (20pt):** Backend 37 (upload, RBAC 401/403/503, lược đồ, Pinata thật) · Frontend 38 (test vector khớp contract, mã hóa/giải mã, chữ ký dùng chung frontend–backend).
- **Ý phụ:** CI GitHub Actions chạy ở mỗi Pull Request; rà soát 15 hạng mục quyền riêng tư (`docs/04` §10).

## Phần 2. Kịch bản video (khoảng 2 phút 45 giây)

Chuẩn bị: bản online (Vercel), 2 profile Chrome: **A** = ví đơn vị phát hành (đã định danh), **B** = ví thường; file mẫu trong `shared/demo/`. Tắt thông báo, ẩn thanh dấu trang. **Không mở `backend/.env`, dashboard Render hoặc Pinata khi đang quay.**

| # | Thời gian | Thao tác trên màn hình | Caption (phụ đề) |
| --- | --- | --- | --- |
| 1 | 0:00–0:10 | Slide tiêu đề TC3 | “Tiêu chí 3 — Lưu trữ IPFS, kiểm soát truy cập và truy xuất” |
| 2 | 0:10–0:35 | Terminal: `python backend/scripts/demo_rbac.py --backend <địa chỉ Render>` → in ra 401 rồi 403 | “Gọi API upload không có chữ ký → 401. Ví không phải đơn vị phát hành → 403 Forbidden” |
| 3 | 0:35–1:05 | Profile A → Issuer Portal → điền form, chọn `bang-tot-nghiep.pdf` + `bang-diem.pdf` → Ký xác nhận → **hộp thoại MetaMask “VeriCred: xác nhận quyền upload lên IPFS”** → Ký | “Đơn vị phát hành ký xác nhận quyền upload — miễn phí, không phải giao dịch” |
| 4 | 1:05–1:20 | Tiến trình hiện CID của file bằng, bảng điểm, metadata → MetaMask ký giao dịch phát hành | “3 loại dữ liệu đã lên IPFS: file bằng, bảng điểm đã mã hóa AES-GCM, metadata JSON” |
| 5 | 1:20–1:30 | Mở link CID bảng điểm trên gateway → nội dung là ký tự rác | “Bảng điểm trên IPFS chỉ là dữ liệu mã hóa — không có khóa thì không đọc được” |
| 6 | 1:30–1:55 | Verifier → nhập số hiệu → **Retrieve từ IPFS & đối chiếu** → “Khớp — file nguyên vẹn” → Mở file bằng gốc | “Retrieve: tải file theo CID ghi trong hợp đồng, SHA-256 khớp documentHash on-chain” |
| 7 | 1:55–2:15 | Kéo-thả `bang-tot-nghiep-da-sua.pdf` → “Không khớp” | “Bản PDF bị sửa một chữ (Khá → Giỏi) → hash khác → phát hiện giả mạo ngay” |
| 8 | 2:15–2:35 | Mở link chia sẻ có khóa → **Xem bảng điểm** → PDF bảng điểm hiện ra; nhập CCCD → “Khớp” | “Chỉ người có khóa/salt do sinh viên chia sẻ mới xem được bảng điểm và đối chiếu CCCD” |
| 9 | 2:35–2:45 | Slide ma trận quyền | “Vai trò lấy trực tiếp từ smart contract — một nguồn sự thật cho cả on-chain và IPFS” |

*Ghi chú quay (cập nhật 27/11):* `lib/share.ts` và User Portfolio đã xong — ở bước 8 lấy link từ mục “Chia sẻ cho nhà tuyển dụng” của Portfolio (tick kèm salt và khóa bảng điểm); Verifier tự điền số hiệu, nhận salt/khóa từ phần `#` rồi xóa phần này khỏi thanh địa chỉ.
