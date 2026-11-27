# 01 · Phân tích yêu cầu

> Đề bài: **Bài tập 05 – Xây dựng hệ thống xác thực bằng cấp và kinh nghiệm làm việc (Blockchain-based Verification)** — môn IS355 Công nghệ Blockchain.

## 1. Bối cảnh & bài toán

Khi tuyển dụng, doanh nghiệp phải **xác minh lý lịch (background check)**: ứng viên nộp bản sao công chứng bằng cấp, HR gửi email/công văn tới trường hoặc công ty cũ rồi chờ phản hồi. Quy trình này:

- **Chậm** — phụ thuộc giờ hành chính và tốc độ phản hồi của bên thứ ba (nhiều ngày).
- **Tốn chi phí** — nhân lực HR, phí chứng thực bản sao, phí dịch vụ xác minh nếu thuê ngoài.
- **Dễ bị làm giả** — bản giấy/scan có thể chỉnh sửa; bên xác minh khó phát hiện.
- **Lặp lại** — cùng một tấm bằng bị xác minh lại ở mỗi lần ứng tuyển.

**Giải pháp:** đơn vị phát hành ghi chứng chỉ lên blockchain công khai (Ethereum). Mỗi chứng chỉ gắn với ví người học dưới dạng **Soulbound Token** (NFT không chuyển nhượng được), file gốc lưu trên **IPFS**. Nhà tuyển dụng chỉ cần **mã chứng chỉ** là xác thực được trong vài giây, miễn phí, không cần liên hệ ai.

## 2. Tác nhân

| Tác nhân | Mô tả | Giao diện | Cần ví? |
| --- | --- | --- | --- |
| Quản trị hệ thống | Đơn vị vận hành (VD: Bộ GD&ĐT) — định danh ví nào là trường học/doanh nghiệp tin cậy | Trang Quản trị | Có (ví admin) |
| Đơn vị phát hành (Issuer) | Trường học (`Education`) hoặc Doanh nghiệp (`Enterprise`) | Issuer Portal | Có |
| Người học / Ứng viên (Holder) | Nhận và quản lý chứng chỉ, chia sẻ cho nhà tuyển dụng | User Portfolio | Có |
| Nhà tuyển dụng (Verifier) | Xác thực chứng chỉ ứng viên cung cấp | Verifier Tool, REST API | **Không** |

```mermaid
flowchart LR
    Admin([Quản trị]) --> UC1[Thêm / gỡ issuer]
    Issuer([Trường học / Doanh nghiệp]) --> UC2[Phát hành chứng chỉ + mint SBT]
    Issuer --> UC3[Thu hồi chứng chỉ]
    Holder([Sinh viên / Ứng viên]) --> UC4[Xem kho chứng chỉ]
    Holder --> UC5[Tạo link / QR chia sẻ]
    Verifier([Nhà tuyển dụng]) --> UC6[Xác thực theo mã / QR]
    Verifier --> UC7[Tải file gốc từ IPFS]
    Verifier --> UC8[Kiểm tra ví nắm giữ SBT]
    Verifier --> UC9[Đối chiếu CCCD / GPA đã băm]
```

## 3. Yêu cầu chức năng ↔ Rubric

Trạng thái cập nhật ngày 27/11/2026 (bản đầu: 19/10/2026): ✅ xong · ⏳ còn TODO (người phụ trách theo [kế hoạch](05-ke-hoach-trien-khai.md)). Đối chiếu đầy đủ với rubric của giảng viên: [docs/09](09-lo-trinh-hoan-thanh.md) §1.

### Tiêu chí 1 — Smart contract (10 điểm)

| Yêu cầu | Hiện thực | Trạng thái |
| --- | --- | --- |
| `issueCredential()` — tạo chứng chỉ gắn với ví cá nhân | `CredentialRegistry.issueCredential(IssueRequest)` | ✅ |
| `revokeCredential()` — đơn vị phát hành hủy chứng chỉ | `revokeCredential(credentialId, reason)` — chỉ issuer gốc, bắt buộc lý do | ✅ |
| `verifyCredential()` — mã chứng chỉ còn hợp lệ không | `verifyCredential(credentialNo)` → `(isValid, status, credential)` | ✅ |
| Ràng buộc **phân quyền** | `ISSUER_ROLE` + hồ sơ issuer `active` (`addIssuer`/`removeIssuer`); loại issuer giới hạn loại chứng chỉ | ✅ |
| Ràng buộc **tính duy nhất** | `mapping(keccak256(credentialNo) ⇒ id)`, trùng → `CredentialNoAlreadyUsed` | ✅ |

### Tiêu chí 2 — Web3.py / Frontend (10 điểm)

| Yêu cầu | Hiện thực | Trạng thái |
| --- | --- | --- |
| Issuer Portal — nhập thông tin, “Ký xác nhận” | `frontend/src/pages/IssuerPortalPage.tsx` + MetaMask (PR #9) | ✅ |
| User Portfolio — danh sách bằng đang sở hữu | `PortfolioPage.tsx` ← `getCredentialsByHolder()`; nhập gói bí mật, link/QR chia sẻ (`lib/share.ts`) | ✅ |
| Verifier Tool — nhập/quét mã → Hợp lệ/Không hợp lệ | `VerifierPage.tsx` (html5-qrcode), tự điền từ link/QR chia sẻ (PR #7, #11) | ✅ |
| Mã hóa CCCD, GPA trước khi lên chain | `lib/crypto.ts` — keccak256 có salt; bảng điểm AES-GCM-256 (PR #1) | ✅ |
| Tương tác bằng Web3.py | `backend/app/services/chain.py`, REST API, CLI (PR #4) | ✅ |

### Tiêu chí 3 — IPFS (10 điểm)

| Yêu cầu | Hiện thực | Trạng thái |
| --- | --- | --- |
| File ảnh/PDF bằng tốt nghiệp | Công khai trên IPFS, `documentCID` + `documentHash` on-chain | ✅ |
| File bảng điểm | Mã hóa AES-GCM trước khi upload, `transcriptCID` on-chain | ✅ |
| Metadata JSON (tên trường, ngành, năm tốt nghiệp, hash PDF) | [Lược đồ](../shared/schemas/credential-metadata.schema.json), backend validate trước khi ghim | ✅ |
| Upload qua Pinata API từ frontend | Frontend → backend (giữ JWT) → Pinata; chỉ ví đơn vị phát hành được upload (RBAC, PR #15) | ✅ |
| Retrieve file gốc qua CID lưu trong contract | Verifier tải theo `documentCID`, so SHA-256 | ✅ |

### Tiêu chí 4 — Token (10 điểm)

| Yêu cầu | Hiện thực | Trạng thái |
| --- | --- | --- |
| Mỗi chứng chỉ = 1 NFT ERC-721 | `CredentialSBT` (`tokenId = credentialId`) | ✅ |
| Không chuyển nhượng được (Soulbound) | Override `_update`, chặn `approve`; chuẩn ERC-5192 (`locked`, `Locked`) | ✅ |
| `mintCredential()` | Registry gọi trong cùng giao dịch `issueCredential` | ✅ |
| `checkOwnership()` | `checkOwnership(holder, tokenId)` — hợp đồng, Verifier (`SbtOwnershipCheck`), REST API và CLI Web3.py | ✅ |

### Yêu cầu báo cáo

- Phân tích blockchain giúp **tiết kiệm thời gian và tiền** so với background check truyền thống → [07-phan-tich-chi-phi.md](07-phan-tich-chi-phi.md).
- Demo kịch bản sinh viên nhận bằng trên MetaMask rồi gửi mã cho công ty xác thực → [06-kich-ban-demo.md](06-kich-ban-demo.md).

## 4. Yêu cầu phi chức năng

| Nhóm | Yêu cầu |
| --- | --- |
| Bảo mật | Repo **public** → không commit private key/JWT/API key; JWT Pinata chỉ nằm ở backend; ví deploy chỉ dùng cho testnet |
| Quyền riêng tư | CCCD/GPA chỉ lưu dạng băm có salt; bảng điểm mã hóa; metadata công khai không chứa dữ liệu nhạy cảm |
| Chi phí | Xác thực = hàm `view` → miễn phí; phát hành ≈ 0,72 triệu gas/chứng chỉ (đo bằng test) |
| Khả dụng | Verifier dùng được không cần ví (RPC chỉ-đọc), trên điện thoại (quét QR) |
| Kiểm thử | Unit test contract phủ 100%; CI chạy test cho cả 3 phần mỗi lần push/PR |
| Trải nghiệm | Giao diện tiếng Việt; lỗi contract hiển thị thành câu dễ hiểu |

## 5. Những điểm đề bài để mở & quyết định của nhóm

Các quyết định đánh dấu **Quiz** do nhóm trưởng chốt ngày 19/10/2026; **Mặc định** là lựa chọn kỹ thuật phổ biến, có thể đổi nếu cả nhóm đồng ý.

| # | Vấn đề | Quyết định | Lý do | Nguồn |
| --- | --- | --- | --- | --- |
| 1 | Phạm vi khung ban đầu | Smart contract hoàn chỉnh + test; frontend/backend dạng khung TODO | Contract là critical path, cố định interface sớm để 3 phần còn lại làm song song | Quiz |
| 2 | Tech stack | Hardhat 3 · React + Vite + TS · ethers v6 · FastAPI + Web3.py · Pinata | Phủ cả hai vế “Web3.py / Frontend”; backend giữ JWT Pinata | Quiz |
| 3 | Deadline | 29/11/2026 (6 tuần) | — | Quiz |
| 4 | Phân công | Mỗi thành viên sở hữu 1 tiêu chí rubric | Trách nhiệm rõ, khớp cách chấm | Quiz |
| 5 | “Băm hoặc mã hóa” CCCD/GPA | Băm keccak256 **có salt**; bảng điểm mã hóa AES-GCM; bằng công khai | CCCD chỉ 12 chữ số, băm trơn bị dò ngược trong vài giây | Quiz |
| 6 | Cách phát SBT | Tự động mint trong `issueCredential` | 1 giao dịch, sinh viên không cần ETH | Quiz |
| 7 | Số hợp đồng | 2: `CredentialRegistry` (TC1) + `CredentialSBT` (TC4) | Khớp rubric, token triển khai độc lập | Mặc định |
| 8 | Phạm vi “duy nhất” | Số hiệu duy nhất **toàn hệ thống**; khuyến nghị tiền tố mã đơn vị (`UIT-2026-…`) | Đúng nghĩa đen đề bài, đơn giản | Mặc định |
| 9 | Thu hồi | Không burn SBT; đánh dấu `revoked` + lý do + thời điểm | Giữ lịch sử minh bạch, kiểm toán được | Mặc định |
| 10 | Gỡ issuer | Chứng chỉ đã cấp giữ nguyên trạng thái, Verifier cảnh báo; issuer đã gỡ vẫn thu hồi được chứng chỉ của mình | Gỡ quyền không làm mất hiệu lực bằng hợp lệ trước đó | Mặc định |
| 11 | Loại issuer ↔ loại chứng chỉ | Trường: Bằng tốt nghiệp, Chứng chỉ · Doanh nghiệp: Chứng chỉ, Xác nhận kinh nghiệm | Doanh nghiệp không được cấp bằng đại học | Mặc định |
| 12 | Mạng | Hardhat local khi phát triển, Sepolia khi demo | Demo thật, có Etherscan để giảng viên kiểm tra | Mặc định |
| 13 | Ai trả gas | Issuer trả khi phát hành/thu hồi; xác thực miễn phí | Giống thực tế: trường chịu chi phí cấp bằng | Mặc định |
| 14 | Chuẩn token | ERC-721 + ERC-5192 (không dùng ERC-1155) | Mỗi bằng là duy nhất; ERC-5192 là chuẩn SBT tối giản | Mặc định |

## 6. Ngoài phạm vi

- Định danh pháp lý thực tế của issuer (giả định admin đã xác minh ngoài chuỗi).
- Chuẩn W3C Verifiable Credentials / DID — nêu ở phần hướng phát triển.
- Mainnet, ví admin đa chữ ký (multisig), hợp đồng nâng cấp được (proxy).
- Ứng dụng di động riêng (Verifier chạy trên trình duyệt điện thoại).
- Xóa dữ liệu đã đưa lên IPFS/blockchain — nêu thành hạn chế trong báo cáo.
