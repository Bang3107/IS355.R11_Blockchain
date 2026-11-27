# Nội dung slide & kịch bản video có caption — Phạm Bằng (mở đầu · Tiêu chí 1 · kết luận)

> Quy chuẩn ([`docs/09`](../09-lo-trinh-hoan-thanh.md) §6): chữ slide **> 18pt** (tiêu đề 32–36pt, nội dung 20–24pt), nền và chữ tương phản rõ; video **2–3 phút**, quay trên **bản online trỏ Sepolia**, **có caption từng bước**, **không để lộ private key, seed phrase, JWT**.
> Hình dùng trong slide lấy từ bản báo cáo Word (thư mục chung, `hinh/`): Hình 3.2 kiến trúc, Hình 3.6 vòng đời, Hình 4.1 Etherscan.

## Phần 0. Thứ tự slide của cả bộ (để ghép ngày 27/11)

| Slide | Nội dung | Người làm |
| --- | --- | --- |
| 1–3 | Mở đầu: bìa, bài toán và giải pháp, kiến trúc | Bằng |
| 4–7 | Tiêu chí 1 — Smart contract | Bằng |
| 8–12 | Tiêu chí 2 — DApp | Hương |
| 13–17 | Tiêu chí 3 — IPFS | Bảo ([bao-slide-va-kich-ban-video.md](bao-slide-va-kich-ban-video.md)) |
| 18–23 | Tiêu chí 4 — Token, Web3.py, Chương 6 chi phí | Vũ ([vu-slide-va-kich-ban-video.md](vu-slide-va-kich-ban-video.md)) |
| 24–25 | Kết luận, cảm ơn | Bằng |

Tổng khoảng 25 slide. Video ghép theo cùng thứ tự: mở đầu (Bằng, 20 giây) → TC1 → TC2 → TC3 → TC4.

## Phần 1. Nội dung 9 slide

### Slide 1 · Bìa

- **Tiêu đề (36pt):** `VeriCred — Xác thực bằng cấp và kinh nghiệm làm việc trên Blockchain`
- **Dòng phụ (22pt):** Đồ án môn IS355.R11 – Công nghệ Blockchain · Bài tập 05 (Blockchain-based Verification)
- **Nhóm (20pt):** Phạm Bằng (nhóm trưởng) · Nguyễn Lan Hương · Nguyễn Gia Bảo · Thái Văn Vũ
- **Góc dưới:** Giảng viên hướng dẫn: *[điền tên]* · Trường ĐH Công nghệ Thông tin – ĐHQG-HCM · 11/2026

### Slide 2 · Bài toán và giải pháp

- **Tiêu đề (32pt):** `Xác minh bằng cấp hôm nay: chậm, tốn kém, dễ làm giả`
- **Cột trái — Quy trình thủ công (22pt):**
  - HR gửi công văn, email tới trường hoặc công ty cũ, chờ nhiều ngày.
  - Tốn phí chứng thực và công sức nhân sự.
  - Bản scan sửa được, khó phát hiện bằng mắt.
  - Cùng một văn bằng bị xác minh lại ở mỗi lần nộp hồ sơ.
- **Cột phải — VeriCred (22pt):**
  - Đơn vị phát hành ghi văn bằng lên Ethereum ngay khi cấp.
  - Người học giữ văn bằng dưới dạng **Soulbound Token** trong ví.
  - Nhà tuyển dụng quét QR, có kết quả **trong vài giây, miễn phí, không cần ví**.

### Slide 3 · Kiến trúc hệ thống

- **Tiêu đề (32pt):** `Kiến trúc VeriCred`
- **Hình chính:** Hình 3.2 (kiến trúc tổng thể), chiếm khoảng 70% slide.
- **3 ý bên dưới (20pt):**
  - Hợp đồng trên **Sepolia** là nguồn dữ liệu gốc; trình duyệt đọc trực tiếp qua RPC.
  - File bằng, bảng điểm đã mã hóa, metadata trên **IPFS (Pinata)**.
  - Backend chỉ giữ JWT Pinata và cung cấp API **Web3.py** cho hệ thống nhân sự.

### Slide 4 · Tiêu chí 1 — Hai hợp đồng, năm nghiệp vụ

- **Tiêu đề (32pt):** `Smart contract: CredentialRegistry + CredentialSBT`
- **Bảng (20pt):**

  | Hàm | Người gọi | Sự kiện |
  | --- | --- | --- |
  | `addIssuer` / `removeIssuer` | Quản trị viên | `IssuerAdded` / `IssuerRemoved` |
  | `issueCredential` (mint SBT cùng giao dịch) | Đơn vị phát hành | `CredentialIssued` |
  | `revokeCredential` (bắt buộc lý do) | Đơn vị đã cấp | `CredentialRevoked` |
  | `verifyCredential` (view, miễn phí) | Bất kỳ ai | — |

- **Chân slide (20pt):** Đã triển khai và **xác minh mã nguồn trên Sepolia**: `CredentialRegistry 0xc71D…eA72` · `CredentialSBT 0x569A…0B11`. Chèn ảnh nhỏ Hình 4.1 (dấu *Source Code Verified*).

### Slide 5 · Ràng buộc 1 — Phân quyền theo vai trò

- **Tiêu đề (32pt):** `Ràng buộc 1: chỉ đơn vị được định danh mới phát hành`
- **Ý chính (22pt):**
  - `AccessControl` (OpenZeppelin): `addIssuer` gắn `onlyRole(DEFAULT_ADMIN_ROLE)`.
  - `onlyTrustedIssuer`: phải **vừa có `ISSUER_ROLE` vừa có hồ sơ đang hoạt động**, nếu không thì lỗi `NotTrustedIssuer`.
  - `_isTypeAllowed`: loại đơn vị quyết định loại chứng chỉ được cấp.
  - Chỉ đơn vị đã cấp mới thu hồi được (`NotCredentialIssuer`).
- **Bảng nhỏ bên phải (20pt):**

  | | Bằng tốt nghiệp | Chứng chỉ | Kinh nghiệm |
  | --- | :---: | :---: | :---: |
  | Trường học | ✔ | ✔ | ✘ |
  | Doanh nghiệp | ✘ | ✔ | ✔ |

### Slide 6 · Ràng buộc 2 — Số hiệu duy nhất và dữ liệu hợp lệ

- **Tiêu đề (32pt):** `Ràng buộc 2: mỗi số hiệu chỉ phát hành một lần`
- **Ý chính (22pt):**
  - `mapping keccak256(số hiệu) ⇒ credentialId`: đã có thì lỗi `CredentialNoAlreadyUsed`.
  - Frontend chuẩn hóa số hiệu (Unicode NFC, viết hoa, bỏ khoảng trắng) và gọi `isCredentialNoUsed` để báo trùng ngay khi gõ.
  - Kiểm tra dữ liệu: ví nhận khác 0, đủ trường bắt buộc, ngày hết hạn ở tương lai.
  - Mọi vi phạm hoàn tác bằng **custom error**, giao diện dịch sang tiếng Việt.
- **Minh họa bên phải:** ảnh Issuer Portal báo “Số hiệu UIT-2026-HTTT-SEED01 đã được dùng” (cắt từ video).

### Slide 7 · Kiểm thử trên testnet

- **Tiêu đề (32pt):** `Kiểm thử: 32 unit test + bộ test case trên Sepolia`
- **Hai khối số liệu lớn (24pt):**
  - **Unit test:** 32/32 đạt · độ phủ mã **100%** (Hardhat, mục 5.1).
  - **End-to-end trên Sepolia:** *[X]/31 test case đạt* · *[N]* giao dịch thật có link Etherscan · ca bị chặn kiểm bằng `eth_call` (`npm run e2e:sepolia`, `docs/10`).
- **Dòng dưới (20pt):** Năm nhóm: quản trị và phân quyền · phát hành · Soulbound Token · thu hồi và xác thực · gỡ quyền đơn vị.
- *[Điền số sau khi chạy `npm run e2e:sepolia`; local 23/11: 31/31 đạt, 6 giao dịch]*

### Slide 24 · Kết luận

- **Tiêu đề (32pt):** `Kết quả đạt được`
- **Bảng (20pt):**

  | Tiêu chí | Kết quả |
  | --- | --- |
  | 1. Smart contract | 5 nghiệp vụ, 2 ràng buộc chính, verify và kiểm thử trên Sepolia |
  | 2. DApp | 4 trang cho 4 vai trò, API + CLI Web3.py, AES-GCM và băm có salt |
  | 3. IPFS | 3 loại dữ liệu, upload + retrieve, chỉ ví đơn vị phát hành được upload |
  | 4. Token | SBT ERC-721 + ERC-5192, chặn chuyển nhượng, hiện trong MetaMask |
  | 5. Chi phí | Xác thực miễn phí, vài giây; phân tích hòa vốn ở Chương 6 |

- **Hướng phát triển (20pt):** W3C Verifiable Credentials và DID · triển khai trên Layer 2 · ví quản trị đa chữ ký · số hiệu duy nhất theo cặp (đơn vị, số hiệu).

### Slide 25 · Cảm ơn

- **Tiêu đề (36pt):** `Cảm ơn thầy/cô và các bạn đã lắng nghe`
- **Hai mã QR (kèm chữ 20pt bên dưới):** bản demo online (`[link Vercel]/verify`) · mã nguồn GitHub.
- **Dòng dưới (20pt):** Hợp đồng trên Sepolia: `0xc71Dc18Ee6c77384cBbfd7Cf77A8554803FAeA72`

## Phần 2. Kịch bản video Tiêu chí 1 (khoảng 2 phút 30 giây)

> **Chuẩn bị trước khi quay:**
>
> - Bản online đã chạy (mở `/api/health` của backend trước vài phút cho Render “thức dậy”).
> - Chrome profile **Quản trị**: MetaMask ví quản trị `0xe1fC…deFB`, mạng Sepolia, còn ít nhất 0,01 ETH.
> - Chrome profile **Ví lạ**: một ví chưa được định danh.
> - Chrome profile **UIT**: ví trường UIT của Hương (đã định danh), dùng cho cảnh trùng số hiệu.
> - Mở sẵn tab Etherscan của `CredentialRegistry`. Tắt thông báo, đóng mọi cửa sổ có private key hay seed phrase.
> - Địa chỉ ví dùng để thêm ở cảnh [2]: ví của Bảo (“Trường thứ hai”), nếu chưa định danh ở bước chuẩn bị.

| Thời gian | Thao tác trên màn hình | Caption (chữ trắng trên nền đen mờ, cỡ ≥ 20pt) |
| --- | --- | --- |
| **0:00 – 0:20** | Tab Etherscan → `CredentialRegistry` → tab **Contract**: dấu *Source Code Verified*, cuộn qua đoạn chú thích hai ràng buộc ở đầu file. | `[1] Hợp đồng CredentialRegistry đã triển khai và xác minh mã nguồn trên Sepolia` |
| **0:20 – 0:55** | Profile Quản trị → trang **Quản trị** → nhập ví Bảo, tên “Trường thứ hai (demo RBAC)”, loại *Cơ sở giáo dục* → **Thêm đơn vị phát hành** → MetaMask **Xác nhận** → thông báo thành công, danh sách có đơn vị mới → bấm link giao dịch. | `[2] Ví quản trị định danh đơn vị phát hành bằng addIssuer()` / `Chỉ ví có DEFAULT_ADMIN_ROLE mới làm được thao tác này` |
| **0:55 – 1:20** | Profile Ví lạ → trang **Quản trị**: hiện “Ví … không có quyền quản trị nên chỉ xem được danh sách”. Sang **Issuer Portal**: chỉ hiện “Ví … chưa được định danh là đơn vị phát hành”, không có form phát hành. | `[3] Ràng buộc 1 — Ví lạ không thêm được đơn vị và không phát hành được chứng chỉ` / `Hợp đồng chặn bằng AccessControl và onlyTrustedIssuer` |
| **1:20 – 1:50** | Profile UIT → **Issuer Portal** → gõ số hiệu `UIT-2026-HTTT-SEED01` (đã phát hành) → báo ngay dưới ô nhập “Số hiệu … đã được dùng. Mỗi số hiệu chỉ phát hành được một lần.”; bấm phát hành cũng không mở MetaMask. | `[4] Ràng buộc 2 — Số hiệu đã tồn tại bị chặn trước khi ký` / `Hợp đồng kiểm tra keccak256(số hiệu) và trả lỗi CredentialNoAlreadyUsed` |
| **1:50 – 2:15** | Tab Etherscan → **Events**: các sự kiện `IssuerAdded`, `CredentialIssued`, `CredentialRevoked`. Sang **Read Contract** → `verifyCredential("UIT-2026-HTTT-SEED01")` → **Query** → `isValid = true`. | `[5] Mọi thao tác đều để lại sự kiện công khai trên Etherscan` / `verifyCredential là hàm view: ai cũng gọi được, không mất phí` |
| **2:15 – 2:30** | Mở `docs/10-test-case-e2e.md` trên GitHub: dòng kết quả tổng và vài link giao dịch. | `[6] Bộ test case end-to-end chạy trên Sepolia: [X]/31 đạt, kèm link giao dịch` |

**Gắn caption:** quay xong thì sửa mốc thời gian trong file phụ đề `.srt` (thư mục chung, `video/bang-tc1.srt`) cho khớp, rồi gắn cứng vào video:

```bash
ffmpeg -i bang-tc1.mp4 -vf "subtitles=bang-tc1.srt:force_style='FontName=Arial,FontSize=22,BorderStyle=3,BackColour=&H80000000'" -c:a copy bang-tc1-caption.mp4
```
