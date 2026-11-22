# Nội dung Slide & Kịch bản Video Demo có Caption — Thái Văn Vũ

> Theo quy chuẩn rubric tiêu chí 5 trong [`docs/09`](../09-lo-trinh-hoan-thanh.md#L124-L135):
> - **Slide:** Cỡ chữ **> 18pt** (khuyến nghị `20–24pt` cho nội dung, `32–36pt` cho tiêu đề); tương phản nền/chữ rõ nét; chỉ dùng từ khóa/bảng/biểu đồ ngắn gọn.
> - **Video:** Thời lượng **2–3 phút**, quay trên **Sepolia** (hoặc bản web online trỏ Sepolia), **bắt buộc có phụ đề (Caption)** cho từng bước, **tuyệt đối không để lộ seed phrase / private key / JWT**.

---

## Phần 1. Nội dung 6 Slide (TC4 + Web3.py + Kiểm thử & Chương 6)

### Slide 1 · Soulbound Token (TC4) — Định danh bằng cấp bất biến
- **Tiêu đề (32pt):** `Soulbound Token (CredentialSBT) — Văn bằng không thể chuyển nhượng`
- **Ý chính (22pt):**
  - Chuẩn sử dụng: **ERC-721** + **ERC-5192** (*Minimal Soulbound NFT*) + **ERC-165**.
  - Quan hệ **1–1**: `tokenId` = `credentialId` bên `CredentialRegistry`.
  - Chỉ `CredentialRegistry` (`MINTER_ROLE`) được phép đúc khi phát hành.
  - Thu hồi **không đốt (Revoke without Burn)**: giữ lại vết lịch sử kiểm toán minh bạch.
- **Minh họa bên phải:** Sơ đồ 3 bước `Issuer → Registry.issueCredential() → SBT.mintCredential() → Locked(tokenId)`.

### Slide 2 · Cơ chế chặn chuyển nhượng & Tích hợp ví MetaMask
- **Tiêu đề (32pt):** `Chặn chuyển nhượng ở tầng EVM & Hiển thị trên MetaMask`
- **Ý chính (22pt):**
  - Ghi đè hook `_update()`: chặn mọi `transferFrom` / `safeTransferFrom` khi `from ≠ 0` và `to ≠ 0` $\rightarrow$ `SoulboundTransferBlocked(tokenId)`.
  - Vô hiệu hóa `approve()` & `setApprovalForAll()` $\rightarrow$ `SoulboundApprovalBlocked()`.
  - Hàm đọc `checkOwnership(holder, tokenId)` & `locked(tokenId)` miễn phí (`eth_call`).
  - Frontend: `<SbtOwnershipCheck />` (Verifier) & `<ImportSbtGuide />` (`wallet_watchAsset`).
- **Minh họa bên phải:** Ảnh chụp NFT `#1` (`VeriCred Credential`) trên MetaMask Sepolia + ảnh cảnh báo chặn khi bấm *Send*.

### Slide 3 · Backend Web3.py & CLI xác thực cho HR
- **Tiêu đề (32pt):** `Tích hợp Web3.py (REST API & CLI cho hệ thống HR)`
- **Ý chính (22pt):**
  - Đọc trực tiếp hợp đồng Sepolia qua `Web3(HTTPProvider)` (không cần ví).
  - 3 API cho bên thứ ba: `/credentials/{no}/verify`, `/holders/{addr}/credentials`, `/ownership`.
  - Đồng bộ hàm băm **CCCD/GPA (`solidity_keccak`)** khớp 100% Solidity & ethers v6.
  - Công cụ dòng lệnh `verify_cli.py`: hỗ trợ kiểm tra tự động hàng loạt (`exit 0 / 1`).
- **Minh họa bên phải:** Ảnh chụp terminal chạy `verify_cli.py` cho ra `HỢP LỆ / KHỚP`.

### Slide 4 · Kiểm thử tự động, Độ phủ 100% & Phân tích bảo mật
- **Tiêu đề (32pt):** `Kiểm thử đa tầng & Phân tích tĩnh bảo mật`
- **Bảng tóm tắt cỡ chữ lớn (20pt):**
  - Smart Contracts (`Hardhat`): **32 / 32 passed** · **100% Line & Statement Coverage**
  - Backend (`pytest`): **35 passed** *(1 skip khi tắt node local)*
  - Frontend (`oxlint` + `build` + `vitest`): **0 lỗi lint** · **123 / 123 unit tests passed**
  - Quét tĩnh **Slither** (`solc 0.8.34`): **0 High** · 0 lỗ hổng reentrancy / phân quyền
- **Chú thích dưới slide:** Hợp đồng đã Verify công khai trên Sepolia Etherscan.

### Slide 5 · Đo lường Gas thực tế: Hardhat Local vs Sepolia (EIP-8037)
- **Tiêu đề (32pt):** `Chi phí Gas thực tế trên Sepolia Testnet`
- **Nội dung chính (20pt):** Chèn hình `assets/bieu-do-so-sanh-gas.png` chiếm 65% chiều rộng slide.
- **3 gạch đầu dòng ngắn bên phải (20pt):**
  - Phát hành (`Degree`): `3,03M gas` (Sepolia) vs `725k gas` (Local `cancun`).
  - Lý do: Sepolia bật **Glamsterdam (EIP-8037)** ngày 06/10/2026, tăng phí tạo state mới.
  - Đọc xác thực (`verifyCredential`, `checkOwnership`): **0 gas (miễn phí)**.

### Slide 6 · Phân tích chi phí & Điểm hòa vốn (Chương 6)
- **Tiêu đề (32pt):** `Hiệu quả kinh tế: Truyền thống vs VeriCred`
- **Nội dung chính:** Chèn hình `assets/bieu-do-chi-phi-tich-luy.png` bên trái.
- **Điểm nhấn số liệu bên phải (20pt):**
  - **Truyền thống:** `~26.000 đ` (lệ phí + công văn) → `~97.000 đ/lần` (gồm công HR), mất **5–10 ngày**.
  - **VeriCred (Base L2):** **~669 đ** một lần duy nhất → **hòa vốn ngay từ N = 1**, xác thực **1–3 giây**.
  - **Mainnet (`0,142 gwei`):** `~19.010 đ` 1 lần → hòa vốn tại **N = 1 – 4 lần**.

---

## Phần 2. Kịch bản quay Video Demo phần TC4 & Web3.py (Thời lượng ~2 phút 45 giây)

> **Chuẩn bị trước khi bấm Record:**
> - Đóng mọi cửa sổ `.env` / MetaMask Settings có chứa Private Key hoặc `PINATA_JWT`.
> - Mở sẵn 3 tab: (1) Trang `Verifier Tool` bản online/Sepolia, (2) Sepolia Etherscan trang NFT `#1`, (3) Terminal ở thư mục `backend/` kích hoạt sẵn `.venv` (đã xuất `RPC_URL` Sepolia & `CHAIN_ID=11155111`).
> - MetaMask chọn đúng mạng **Sepolia**, có sẵn NFT `#1` ở tab **NFTs**.

| Mốc thời gian | Thao tác trên màn hình | Caption hiển thị (Chữ trắng nền đen bán trong suốt, cỡ ≥ 20pt) |
| --- | --- | --- |
| **0:00 – 0:25** | Mở trình duyệt có MetaMask → bấm tab **NFTs** → click vào NFT **VeriCred Credential `#1`** (hiện tên bằng + ảnh huy hiệu + địa chỉ `0x569A…0B11`). Click sang tab Etherscan xem transaction `Mint` & sự kiện `Locked(1)`. | `[1] Chứng chỉ được đúc thành Soulbound Token (ERC-721 + ERC-5192) vào ví người học` / `Etherscan xác nhận sự kiện Transfer & Locked(tokenId = 1)` |
| **0:25 – 1:00** | Quay lại NFT `#1` trong MetaMask → bấm nút **Gửi (Send)** → dán địa chỉ ví khác (VD `0xe1fC…deFB` hoặc `0x0000…dEaD`) → bấm Tiếp → chỉ chuột vào cảnh báo đỏ / nút bị chặn từ chối giao dịch (hoặc minh họa gọi `transferFrom` trên Etherscan Write Contract hiện lỗi `SoulboundTransferBlocked`). | `[2] Kiểm chứng cơ chế Soulbound: Thử chuyển nhượng NFT sang ví khác` / `Hợp đồng tự động chặn bằng lỗi SoulboundTransferBlocked — bằng cấp không thể mua bán` |
| **1:00 – 1:45** | Chuyển sang tab web **Verifier Tool** → nhập mã `UIT-2026-HTTT-SEED01` → bấm **Xác thực** → cuộn xuống khung **"Quyền sở hữu Soulbound Token"**. Gõ thử ví đúng (`0x6b00…fCa08`) → hiện huy hiệu xanh; sau đó thử gõ ví khác (`0xe1fC…deFB`) → hiện huy hiệu đỏ *KHÔNG nắm giữ*. | `[3] Nhà tuyển dụng kiểm tra quyền sở hữu SBT trực tiếp không cần ví` / `Hàm checkOwnership() trả TRUE với ví chủ nhân và FALSE với ví giả mạo` |
| **1:45 – 2:45** | Chuyển sang Terminal (`backend/`) → chạy lệnh CLI `verify_cli.py` cho mã `UIT-2026-HTTT-SEED01` (kèm `--holder`, `--cccd`, `--gpa`, `--salt`) → hiện `HỢP LỆ`, `SBT KHỚP`, `CCCD/GPA KHỚP`. Sau đó chạy tiếp với mã đã thu hồi `UIT-2026-CC-SEED02` → hiện `ĐÃ THU HỒI` kèm lý do. | `[4] Công cụ Web3.py CLI giúp hệ thống HR xác thực tự động qua dòng lệnh` / `Kiểm tra đồng thời trạng thái on-chain, chủ sở hữu SBT và hash CCCD/GPA` / `Chứng chỉ thu hồi vẫn giữ SBT làm lịch sử và báo ĐÃ THU HỒI kèm lý do` |
