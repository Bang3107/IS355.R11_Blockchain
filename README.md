<p align="center">
  <a href="https://www.uit.edu.vn/" title="Trường Đại học Công nghệ Thông tin" style="border: 5;">
    <img src="https://i.imgur.com/WmMnSRt.png" alt="Trường Đại học Công nghệ Thông tin | University of Information Technology">
  </a>
</p>

<!-- Title -->
<h1 align="center"><b>IS355 - CÔNG NGHỆ BLOCKCHAIN</b></h1>

<p align="center">
  <b>VeriCred — Hệ thống xác thực bằng cấp &amp; kinh nghiệm làm việc trên Blockchain</b>
</p>

<p align="center">
  <img alt="Solidity" src="https://img.shields.io/badge/Solidity-0.8.34-363636?logo=solidity">
  <img alt="Hardhat" src="https://img.shields.io/badge/Hardhat-3-yellow">
  <img alt="OpenZeppelin" src="https://img.shields.io/badge/OpenZeppelin-5.6-4E5EE4">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-Web3.py-009688?logo=fastapi&logoColor=white">
  <img alt="IPFS" src="https://img.shields.io/badge/IPFS-Pinata-65C2CB?logo=ipfs&logoColor=white">
  <img alt="CI" src="https://github.com/Bang3107/IS355.R11_Blockchain/actions/workflows/ci.yml/badge.svg">
</p>

## BẢNG MỤC LỤC
* [Giới thiệu môn học](#gioithieumonhoc)
* [Giảng viên hướng dẫn](#giangvien)
* [Thành viên nhóm](#thanhvien)
* [Đồ án môn học](#doan)
  * [Giới thiệu đề tài](#detai)
  * [Đáp ứng yêu cầu đề bài](#rubric)
  * [Kiến trúc & công nghệ](#kientruc)
  * [Cấu trúc thư mục](#cautruc)
  * [Chạy nhanh](#chay-nhanh)
  * [Tài liệu](#tailieu)
  * [Tiến độ](#tiendo)


## GIỚI THIỆU MÔN HỌC
<a name="gioithieumonhoc"></a>
* **Tên môn học**: Công nghệ Blockchain
* **Mã môn học**: IS355
* **Lớp học**: IS355.R11
* **Năm học**: 2026-2027 (Học kỳ 1)


## GIẢNG VIÊN HƯỚNG DẪN
<a name="giangvien"></a>
* *(cập nhật tên giảng viên)*


## THÀNH VIÊN NHÓM
<a name="thanhvien"></a>
| STT | MSSV | Họ và Tên | Vai trò | Github | Email |
| :---: | :---: | :--- | :--- | :--- | :--- |
| 1 | *(cập nhật)* | Phạm Bằng | Nhóm trưởng · TC1 Smart contract | [Bang3107](https://github.com/Bang3107) | *(cập nhật)* |
| 2 | 23521816 | Thái Văn Vũ | TC4 Soulbound Token · Web3.py | [VuHT02](https://github.com/VuHT02)| 23521816@gm.uit.edu.vn|
| 3 | 23520588 | Nguyễn Lan Hương | TC2 Frontend | [Hinno](https://github.com/HinnoNguyen) | 23520588@gm.uit.edu.vn |
| 4 | 23520121 | Nguyễn Gia Bảo | TC3 IPFS · Backend | [VN-Hugo](https://github.com/VN-Hugo) | 23520121@gm.uit.edu.vn |



## ĐỒ ÁN MÔN HỌC
<a name="doan"></a>

### 📌 Đề tài: Bài tập 05 – Xây dựng hệ thống xác thực bằng cấp và kinh nghiệm làm việc (Blockchain-based Verification)
<a name="detai"></a>

#### 📖 Giới thiệu đề tài

Xác minh bằng cấp và kinh nghiệm làm việc (background check) hiện nay vẫn thủ công: ứng viên nộp bản sao công chứng, nhà tuyển dụng gửi công văn tới trường hoặc công ty cũ rồi chờ nhiều ngày — tốn chi phí và vẫn có nguy cơ bằng giả.

**VeriCred** đưa quy trình này lên blockchain Ethereum:

- **Trường học / Doanh nghiệp** (đã được định danh) phát hành chứng chỉ số; mỗi chứng chỉ được mint thành **Soulbound Token** — NFT không thể chuyển nhượng — vào ví người học.
- **Sinh viên / Ứng viên** quản lý kho chứng chỉ trong ví MetaMask và chia sẻ bằng link hoặc QR.
- **Nhà tuyển dụng** quét mã để biết **Hợp lệ / Không hợp lệ** trong vài giây, miễn phí, không cần ví và không cần liên hệ bên thứ ba.

File bằng, bảng điểm và metadata lưu trên **IPFS**; số CCCD và GPA chỉ lên chain dưới dạng **băm có salt**, bảng điểm được **mã hóa AES-GCM** trước khi upload.

<a name="rubric"></a>
#### ✅ Đáp ứng yêu cầu đề bài

| Tiêu chí | Yêu cầu | Hiện thực | Phụ trách |
| --- | --- | --- | --- |
| **TC1** Smart contract | `issueCredential`, `revokeCredential`, `verifyCredential`; phân quyền issuer; số hiệu duy nhất | [`CredentialRegistry.sol`](blockchain/contracts/CredentialRegistry.sol) | Phạm Bằng |
| **TC2** Web3.py / Frontend | Issuer Portal, User Portfolio, Verifier Tool; băm CCCD/GPA trước khi lên chain | [`frontend/`](frontend/) (React + ethers) · [`backend/`](backend/) (Web3.py) | Nguyễn Lan Hương · Thái Văn Vũ |
| **TC3** IPFS | File bằng, bảng điểm, metadata JSON; upload qua Pinata; retrieve theo CID trong contract | [`backend/app/services/pinata.py`](backend/app/services/pinata.py) · [`shared/schemas`](shared/schemas/credential-metadata.schema.json) | Nguyễn Gia Bảo |
| **TC4** Token | Soulbound Token ERC-721 không chuyển nhượng; `mintCredential`, `checkOwnership` | [`CredentialSBT.sol`](blockchain/contracts/CredentialSBT.sol) (ERC-721 + ERC-5192) | Thái Văn Vũ |
| Báo cáo | Phân tích tiết kiệm thời gian & chi phí so với quy trình truyền thống | [`docs/07`](docs/07-phan-tich-chi-phi.md) | Phạm Bằng · Nguyễn Gia Bảo |

<a name="kientruc"></a>
#### 🏗️ Kiến trúc & công nghệ

```mermaid
flowchart LR
    U["Trình duyệt<br/>Issuer Portal · Portfolio · Verifier"] -- "ký giao dịch" --> MM["MetaMask"]
    MM --> R["CredentialRegistry"]
    R -- "mintCredential()" --> S["CredentialSBT<br/>ERC-721 + ERC-5192"]
    U -- "eth_call, không cần ví" --> R
    U -- "upload file / metadata" --> BE["Backend FastAPI<br/>+ Web3.py"]
    BE -- "JWT" --> P[("Pinata / IPFS")]
    U -- "tải file theo CID" --> P
    BE -- "Web3.py" --> R
```

| Thành phần | Công nghệ |
| --- | --- |
| Smart contract | Solidity 0.8.34 · OpenZeppelin Contracts 5.6 · Hardhat 3 (mocha + ethers) · mạng Hardhat local & Sepolia |
| Frontend | React 19 · Vite 8 · TypeScript 7 · ethers v6 · MetaMask · qrcode.react · html5-qrcode |
| Backend | FastAPI · Web3.py 8 · httpx · Pydantic · jsonschema |
| Lưu trữ | IPFS qua Pinata (API v3) |
| CI | GitHub Actions — test contract, lint/build/test frontend, pytest backend |

Chi tiết: [docs/02-kien-truc-he-thong.md](docs/02-kien-truc-he-thong.md).

<a name="cautruc"></a>
#### 📁 Cấu trúc thư mục

```text
IS355.R11_Blockchain/
├── blockchain/     # Smart contracts, test, script deploy/seed/verify (Hardhat 3)
├── frontend/       # Issuer Portal, User Portfolio, Verifier Tool, Quản trị (React)
├── backend/        # Proxy upload Pinata + API xác thực bằng Web3.py (FastAPI)
├── shared/         # JSON Schema metadata chứng chỉ + ví dụ
├── docs/           # Phân tích, thiết kế, kế hoạch, demo, chi phí, đề cương báo cáo
├── .github/        # CI, mẫu Pull Request / Issue
└── CONTRIBUTING.md # Quy ước làm việc nhóm
```

<a name="chay-nhanh"></a>
#### 🚀 Chạy nhanh (local)

Yêu cầu: Node.js 22+, Python 3.11+, MetaMask.

```bash
# 1) Blockchain local + hợp đồng + dữ liệu mẫu
cd blockchain
npm install
npm test                 # 32 test, coverage 100%
npm run node             # để terminal này chạy

# terminal mới
cd blockchain
npm run deploy:local
npm run seed:local

# 2) Backend
cd backend
python -m venv .venv && source .venv/Scripts/activate   # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
uvicorn app.main:app --reload                          # http://localhost:8000/docs

# 3) Frontend
cd frontend
npm install
cp .env.example .env.local
npm run dev                                            # http://localhost:5173
```

Trang chủ frontend có mục **Trạng thái cấu hình** — hiện “OK — 2 chứng chỉ on-chain” là toàn bộ đã kết nối đúng. Hướng dẫn chi tiết và deploy Sepolia: [blockchain/README.md](blockchain/README.md).

<a name="tailieu"></a>
#### 📚 Tài liệu

| Tài liệu | Nội dung |
| --- | --- |
| [01 · Phân tích yêu cầu](docs/01-phan-tich-yeu-cau.md) | Bài toán, tác nhân, yêu cầu ↔ rubric, các quyết định thiết kế |
| [02 · Kiến trúc hệ thống](docs/02-kien-truc-he-thong.md) | Thành phần, luồng nghiệp vụ, API |
| [03 · Thiết kế smart contract](docs/03-thiet-ke-smart-contract.md) | Lược đồ dữ liệu, ràng buộc logic, soulbound, kiểm thử, gas |
| [04 · IPFS & bảo mật dữ liệu](docs/04-ipfs-va-bao-mat-du-lieu.md) | Metadata, băm có salt, mã hóa bảng điểm, link chia sẻ |
| [05 · Kế hoạch triển khai](docs/05-ke-hoach-trien-khai.md) | Phân công, timeline 6 tuần, rủi ro |
| [06 · Kịch bản demo](docs/06-kich-ban-demo.md) | Kịch bản trình diễn 10 phút |
| [07 · Phân tích chi phí](docs/07-phan-tich-chi-phi.md) | So sánh với background check truyền thống |
| [08 · Đề cương báo cáo](docs/08-de-cuong-bao-cao.md) | Chương mục & người phụ trách |
| [09 · Lộ trình hoàn thành](docs/09-lo-trinh-hoan-thanh.md) | Đối chiếu rubric, việc từng người, lịch 22/11 → 29/11 |

<a name="tiendo"></a>
#### 🗓️ Tiến độ

*Cập nhật 27/11/2026* · ✅ xong · 🟡 đang làm · 🔴 trễ hạn · ⏳ chưa tới hạn · Lộ trình hoàn thành theo rubric: [docs/09](docs/09-lo-trinh-hoan-thanh.md)

| Mốc | Hạn | Nội dung | Trạng thái | Ghi chú |
| --- | --- | --- | :---: | --- |
| M0 | 19/10/2026 | Khung dự án, smart contract hoàn chỉnh (32 test, coverage 100%), tài liệu | ✅ | |
| M1 | 25/10/2026 | Môi trường 4 thành viên, contract trên Sepolia, kết nối ví, upload IPFS | ✅ | Sepolia ([#4](https://github.com/Bang3107/IS355.R11_Blockchain/pull/4)) · upload IPFS ([#1](https://github.com/Bang3107/IS355.R11_Blockchain/pull/1)) · kết nối ví ([#2](https://github.com/Bang3107/IS355.R11_Blockchain/pull/2)) |
| M2 | 08/11/2026 | MVP end-to-end trên local | ✅ | Verifier Tool ([#7](https://github.com/Bang3107/IS355.R11_Blockchain/pull/7)) · Issuer Portal ([#9](https://github.com/Bang3107/IS355.R11_Blockchain/pull/9)) · User Portfolio + link/QR chia sẻ ([#17](https://github.com/Bang3107/IS355.R11_Blockchain/pull/17), chờ duyệt) · kiểm thử trên trình duyệt 45/45 (`npm run e2e:browser`) |
| M3 | 15/11/2026 | Chạy trên Sepolia, feature freeze | ✅ | RBAC upload IPFS ([#15](https://github.com/Bang3107/IS355.R11_Blockchain/pull/15)) · đối chiếu CCCD/GPA ([#11](https://github.com/Bang3107/IS355.R11_Blockchain/pull/11)) · **bộ test case E2E trên Sepolia 31/31** ([docs/10](docs/10-test-case-e2e.md), [#18](https://github.com/Bang3107/IS355.R11_Blockchain/pull/18)) · ví demo UIT, Công ty ABC đã định danh |
| M4 | 22/11/2026 | Bản nháp báo cáo + video demo | 🟡 | Đủ các mục báo cáo dạng markdown ([#13](https://github.com/Bang3107/IS355.R11_Blockchain/pull/13), [#16](https://github.com/Bang3107/IS355.R11_Blockchain/pull/16), [#18](https://github.com/Bang3107/IS355.R11_Blockchain/pull/18)) · 27/11: ghép Word + PDF, slide PowerPoint, video demo trên Sepolia có phụ đề ([docs/12](docs/12-chuan-bi-quay-demo.md)) |
| M5 | 29/11/2026 | Nộp bài | ⏳ | Tổng duyệt 28/11, tag `v1.0.0`, nộp 29/11 |

**Hợp đồng trên Sepolia** (deploy & verify 16/11/2026): `CredentialRegistry` [`0xc71D…eA72`](https://sepolia.etherscan.io/address/0xc71Dc18Ee6c77384cBbfd7Cf77A8554803FAeA72#code) · `CredentialSBT` [`0x569A…0B11`](https://sepolia.etherscan.io/address/0x569A64b4C0dbCab8BC229eF25BCfeF869Ea40B11#code) · ví demo (27/11): Trường ĐH CNTT [`0x60e4…f4f7`](https://sepolia.etherscan.io/address/0x60e4dfacACff7e9DFf7bD8c290ED6a2a5570f4f7), Công ty ABC [`0xa88C…55C7`](https://sepolia.etherscan.io/address/0xa88Cf5aA914F73373B9679e3024Cf905604155C7)

**Theo thành viên**

| Thành viên | Đã vào `main` | Chờ review | Việc tiếp theo |
| --- | --- | --- | --- |
| Phạm Bằng · TC1 | Smart contract + test, CI, khung frontend/backend, tài liệu · [#2](https://github.com/Bang3107/IS355.R11_Blockchain/pull/2): kết nối ví + trang Quản trị · [#9](https://github.com/Bang3107/IS355.R11_Blockchain/pull/9): Issuer Portal · [#10](https://github.com/Bang3107/IS355.R11_Blockchain/pull/10): lộ trình theo rubric · [#12](https://github.com/Bang3107/IS355.R11_Blockchain/pull/12): bộ test case E2E | [#17](https://github.com/Bang3107/IS355.R11_Blockchain/pull/17): User Portfolio, `lib/share.ts`, test trên trình duyệt (LH-5) · [#18](https://github.com/Bang3107/IS355.R11_Blockchain/pull/18): báo cáo TC2, slide + kịch bản video TC1/TC2, `docs/10` Sepolia 31/31, hướng dẫn quay | Ghép báo cáo Word/PDF, slide, video · tag `v1.0.0` · nộp |
| Thái Văn Vũ · TC4 | [#4](https://github.com/Bang3107/IS355.R11_Blockchain/pull/4): deploy + verify Sepolia, API + CLI Web3.py, SBT · [#6](https://github.com/Bang3107/IS355.R11_Blockchain/pull/6), [#8](https://github.com/Bang3107/IS355.R11_Blockchain/pull/8): seed + gas Sepolia · [#13](https://github.com/Bang3107/IS355.R11_Blockchain/pull/13): báo cáo TC4, Web3.py, kiểm thử, chương 6, minh chứng SBT | — | Soát chính tả phần mình trên bản ghép |
| Nguyễn Lan Hương · TC2 | [#7](https://github.com/Bang3107/IS355.R11_Blockchain/pull/7): Verifier Tool, nút sáng/tối, trang 404 | — | Rà soát phần TC2 ở [#17](https://github.com/Bang3107/IS355.R11_Blockchain/pull/17), [#18](https://github.com/Bang3107/IS355.R11_Blockchain/pull/18) · soát chính tả trên bản ghép |
| Nguyễn Gia Bảo · TC3 | [#1](https://github.com/Bang3107/IS355.R11_Blockchain/pull/1): IPFS, băm/mã hóa, Retrieve · [#11](https://github.com/Bang3107/IS355.R11_Blockchain/pull/11): đối chiếu CCCD/GPA, checklist riêng tư · [#14](https://github.com/Bang3107/IS355.R11_Blockchain/pull/14): cấu hình deploy Vercel + Render · [#15](https://github.com/Bang3107/IS355.R11_Blockchain/pull/15): RBAC upload IPFS · [#16](https://github.com/Bang3107/IS355.R11_Blockchain/pull/16): báo cáo TC3 + file demo | — | Ghi địa chỉ bản online vào [docs/11](docs/11-trien-khai-online.md) · soát chính tả trên bản ghép |
