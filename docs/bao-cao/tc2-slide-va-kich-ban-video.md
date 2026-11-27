# Nội dung slide & kịch bản video có caption — Tiêu chí 2 (DApp)

> Slide 8–12 trong bộ slide chung (thứ tự ở [bang-slide-va-kich-ban-video.md](bang-slide-va-kich-ban-video.md) Phần 0).
> Quy chuẩn ([`docs/09`](../09-lo-trinh-hoan-thanh.md) §6): chữ slide **> 18pt** (tiêu đề 32–36pt, nội dung 20–24pt), nền và chữ tương phản rõ; video **2–3 phút**, quay trên **bản online trỏ Sepolia**, **có caption từng bước**, **không để lộ private key, seed phrase, JWT**.
> Ảnh trong slide cắt từ video (Issuer Portal, Portfolio, Verifier trên điện thoại).

## Phần 1. Nội dung 5 slide

### Slide 8 · Tiêu chí 2 — Một DApp cho bốn vai trò

- **Tiêu đề (32pt):** `DApp: bốn vai trò, năm trang, dữ liệu đọc thẳng từ blockchain`
- **Bảng (20pt):**

  | Trang | Ai dùng | Tương tác on-chain |
  | --- | --- | --- |
  | Quản trị | Quản trị viên | Gửi giao dịch `addIssuer`, `removeIssuer` |
  | Issuer Portal | Trường học, doanh nghiệp | Gửi giao dịch `issueCredential` (mint SBT), `revokeCredential` |
  | User Portfolio | Người học | Đọc `getCredentialsByHolder`, tạo link / QR chia sẻ |
  | Verifier Tool | Nhà tuyển dụng (không cần ví) | Đọc `verifyCredential`, `checkOwnership` — miễn phí |

- **Chân slide (20pt):** React 19 · ethers.js v6 · MetaMask · backend FastAPI + Web3.py (API cho hệ thống nhân sự — Tiêu chí 4).

### Slide 9 · Issuer Portal — kiểm tra trước khi ký

- **Tiêu đề (32pt):** `Issuer Portal: kiểm tra trước khi ký, không để giao dịch lỗi`
- **Ý chính (22pt):**
  - Số hiệu trùng báo **ngay khi gõ** (`isCredentialNoUsed`), chỉ hiện loại chứng chỉ đơn vị được phép cấp.
  - Một nút “Ký xác nhận”: băm CCCD/GPA, mã hóa bảng điểm, upload IPFS, rồi MetaMask ký `issueCredential`.
  - Kết quả: mã SBT, link Etherscan và **gói bí mật** (QR / JSON) giao cho người học.
- **Hình bên phải:** ảnh tiến trình 7 bước + hộp thoại MetaMask (cắt từ video, cảnh [2]).

### Slide 10 · User Portfolio — người học tự quyết chia sẻ gì

- **Tiêu đề (32pt):** `User Portfolio: bằng nằm trong ví, người học tự quyết chia sẻ gì`
- **Ý chính (22pt):**
  - Kết nối ví → danh sách chứng chỉ và trạng thái, đọc trực tiếp từ hợp đồng.
  - Nhập gói bí mật bằng mã QR hoặc file JSON.
  - Chọn kèm **salt** (cho đối chiếu CCCD/GPA) và/hoặc **khóa bảng điểm**.
- **Dòng mã (20pt, nền xám):** `…/verify?no=UIT-2026-HTTT-DEMO02&holder=0x…  #s=…&k=…` — chú thích: “phần sau dấu # không bao giờ gửi lên máy chủ”.
- **Hình:** ảnh thẻ “Chia sẻ cho nhà tuyển dụng” có mã QR (cảnh [4]).

### Slide 11 · Verifier Tool — kết quả trong vài giây

- **Tiêu đề (32pt):** `Verifier Tool: quét QR, có kết quả trong vài giây, không cần ví`
- **Bốn ô màu (24pt):** **HỢP LỆ** (xanh) · **ĐÃ THU HỒI** + lý do (đỏ) · **HẾT HẠN** (vàng) · **KHÔNG TỒN TẠI** (đỏ).
- **Ý phụ (20pt):** kèm bằng chứng — đơn vị cấp còn được định danh, ví ứng viên đang giữ SBT, file bằng khớp SHA-256, CCCD/GPA khớp, xem bảng điểm.
- **Hình:** ảnh màn hình điện thoại “HỢP LỆ” (cảnh [5]).

### Slide 12 · Bảo vệ dữ liệu và độ tin cậy

- **Tiêu đề (32pt):** `Mã hóa dữ liệu nhạy cảm và kiểm thử giao diện`
- **Cột trái — Mã hóa (22pt):**
  - CCCD, GPA: `keccak256(salt ‖ dữ liệu)`, salt 32 byte riêng từng chứng chỉ.
  - Bảng điểm: **AES-GCM-256** trên trình duyệt, IPFS chỉ giữ bản mã.
  - Máy chủ, Pinata, blockchain không thấy dữ liệu gốc.
- **Cột phải — Độ tin cậy (22pt):**
  - 9 điều kiện của hợp đồng được kiểm tra trước khi mở MetaMask.
  - Lỗi ví / hợp đồng dịch sang tiếng Việt.
  - **165** unit test frontend + **45/45** kiểm tra trên trình duyệt (chạy cả kịch bản demo) đều đạt.

## Phần 2. Kịch bản video Tiêu chí 2 (khoảng 3 phút)

> **Chuẩn bị trước khi quay** (chi tiết: [`docs/12`](../12-chuan-bi-quay-demo.md)):
>
> - Bản online đã chạy; mở `/api/health` của backend vài phút trước cho Render “thức dậy”.
> - Chrome profile **UIT**: ví đơn vị *Cơ sở giáo dục* đã được định danh, mạng Sepolia, có Sepolia ETH.
> - Chrome profile **Sinh viên**: ví người học (không cần ETH).
> - **Điện thoại** của nhà tuyển dụng: không cài ví, mở sẵn trình ghi màn hình (hoặc phản chiếu màn hình lên máy tính). Dự phòng: Chrome trên máy tính ở chế độ điện thoại (DevTools → *Toggle device toolbar*).
> - File mẫu trong `shared/demo/`: `bang-tot-nghiep.pdf`, `bang-diem.pdf`. Số hiệu chưa dùng: `UIT-2026-HTTT-DEMO02`.
> - Dữ liệu giả cố định: họ tên *Nguyễn Văn A*, CCCD `079205001234`, ngành *Hệ thống thông tin*, GPA `3.45` thang 4.
> - Tắt thông báo; không mở file `.env`, dashboard Render/Pinata hay cửa sổ có seed phrase khi đang quay.

| # | Thời gian | Thao tác trên màn hình | Caption (chữ trắng trên nền đen mờ, cỡ ≥ 20pt) |
| --- | --- | --- | --- |
| 1 | 0:00 – 0:12 | Slide 8 | `[1] Tiêu chí 2 — DApp: Issuer Portal, User Portfolio, Verifier Tool` |
| 2 | 0:12 – 0:55 | Profile UIT → **Issuer Portal**: dòng xanh “Đơn vị phát hành: …”. Dán ví sinh viên, điền họ tên, CCCD, số hiệu `UIT-2026-HTTT-DEMO02`, tên bằng, ngành, GPA; chọn 2 file PDF → **Ký xác nhận & phát hành** → MetaMask *Ký* thông điệp upload → MetaMask *Xác nhận* giao dịch → tiến trình chạy hết → kết quả có SBT #, link giao dịch, **gói bí mật** (QR). Bấm **Tải file JSON**. | `[2] Trường phát hành bằng: băm CCCD/GPA, mã hóa bảng điểm, lưu IPFS rồi mới ký` / `Một giao dịch issueCredential ghi chứng chỉ và mint Soulbound Token cho sinh viên` |
| 3 | 0:55 – 1:25 | Profile Sinh viên → **User Portfolio** → **Kết nối ví MetaMask** → thẻ “Bằng Kỹ sư…” trạng thái *Hợp lệ* → **Chọn file JSON** (gói vừa tải) → “Đã lưu gói bí mật”. | `[3] Sinh viên thấy bằng trong ví, nhập gói bí mật (salt + khóa bảng điểm) trường giao` |
| 4 | 1:25 – 1:45 | Cuộn xuống **Chia sẻ cho nhà tuyển dụng**: bỏ tick rồi tick lại *Salt* để thấy link đổi; mã QR hiện bên trái. | `[4] Sinh viên tự chọn chia sẻ gì — salt và khóa nằm sau dấu #, không gửi lên máy chủ` |
| 5 | 1:45 – 2:15 | **Điện thoại**: mở camera quét QR trên màn hình máy tính → Verifier mở ra: **HỢP LỆ**, tên người nhận, đơn vị cấp “Đang được định danh”, “Ví ứng viên đang nắm giữ SBT của bằng này”. | `[5] Nhà tuyển dụng quét QR bằng điện thoại: HỢP LỆ trong vài giây, không cần ví, không mất phí` |
| 6 | 2:15 – 2:35 | Điện thoại: mục **Đối chiếu CCCD / GPA** đã có salt → nhập `079205001234`, `3.45` → **Đối chiếu** → *Khớp*, *Khớp*. Bấm **Xem bảng điểm** → PDF bảng điểm mở ra (trình duyệt chặn cửa sổ mới thì bấm **Tải bảng điểm đã giải mã**). | `[6] Đối chiếu CCCD/GPA ứng viên khai: Khớp — dữ liệu chỉ được băm ngay trên điện thoại` |
| 7 | 2:35 – 2:55 | Profile UIT → bảng **Chứng chỉ đã phát hành** → dòng `DEMO02` → **Thu hồi** → lý do “Sai thông tin ngành học” → **Xác nhận thu hồi** → MetaMask *Xác nhận* → dòng chuyển *Đã thu hồi*. | `[7] Trường thu hồi bằng — lý do được ghi công khai trên blockchain` |
| 8 | 2:55 – 3:10 | Điện thoại: bấm **Kiểm tra lại** → **ĐÃ THU HỒI** kèm lý do và thời điểm. | `[8] Verifier cập nhật ngay: ĐÃ THU HỒI, kèm lý do và thời điểm thu hồi` |

**Gắn caption:** file phụ đề mẫu `video/tc2-dapp.srt` (thư mục báo cáo chung). Quay xong sửa mốc thời gian cho khớp rồi gắn cứng vào video:

```bash
ffmpeg -i tc2-dapp.mp4 -vf "subtitles=tc2-dapp.srt:force_style='FontName=Arial,FontSize=22,BorderStyle=3,BackColour=&H80000000'" -c:a copy tc2-dapp-caption.mp4
```

**Lưu ý:** cảnh [7] thu hồi `DEMO02`, nên các video Tiêu chí 3, 4 dùng chứng chỉ `UIT-2026-HTTT-DEMO01` (phát hành lúc chuẩn bị, không thu hồi) — xem thứ tự quay trong [`docs/12`](../12-chuan-bi-quay-demo.md).
