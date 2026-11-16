# frontend/ — Issuer Portal · User Portfolio · Verifier Tool

React 19 + Vite 8 + TypeScript 7 + ethers v6, kết nối MetaMask. Đây là **khung**: cấu hình, định tuyến, đọc hợp đồng đã chạy được; các trang và thư viện nghiệp vụ còn `TODO(<tên>)` theo [kế hoạch](../docs/05-ke-hoach-trien-khai.md).

## Chạy

```bash
cd frontend
npm install
cp .env.example .env.local   # mặc định trỏ tới Hardhat local
npm run dev                  # http://localhost:5173
```

Trước đó cần có blockchain local + hợp đồng đã deploy (xem [blockchain/README.md](../blockchain/README.md)). Trang chủ có khung **“Trạng thái cấu hình”** đọc `totalCredentials()` từ hợp đồng — hiện “OK” là cấu hình đúng.

| Lệnh | Mô tả |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Type-check (tsc) + build production |
| `npm run lint` | oxlint |
| `npm test` | vitest (`src/**/*.test.ts`) |

## Cấu trúc

```text
src/
├── config.ts               # chainId, RPC, backend, gateway, địa chỉ hợp đồng theo chain
├── contracts/              # ABI + deployments.json — SINH TỰ ĐỘNG bởi blockchain/scripts, không sửa tay
├── lib/
│   ├── contracts.ts        # ✅ getRegistry() / getSbt() / getReadProvider()
│   ├── types.ts            # ✅ kiểu & enum khớp Solidity, nhãn tiếng Việt, hàm parse kết quả
│   ├── wallet.ts           # ⏳ TODO(huong)  kết nối MetaMask, đổi mạng, useWallet
│   ├── share.ts            # ⏳ TODO(huong)  link/QR chia sẻ cho nhà tuyển dụng
│   ├── crypto.ts           # ✅ salt, băm CCCD/GPA, SHA-256 file, kiểm tra toàn vẹn, AES-GCM
│   ├── ipfs.ts             # ✅ upload qua backend, tải theo CID, Retrieve + so SHA-256
│   ├── metadata.ts         # ✅ dựng metadata JSON theo shared/schemas
│   ├── issuance.ts         # ✅ prepareIssuance(): băm → mã hóa → upload IPFS → IssueRequest + gói bí mật
│   ├── sbt.ts              # ✅ verifySbtOwnership(), buildSbtImportInfo(), watchSbtInMetaMask()
│   └── todo.ts             # helper đánh dấu chức năng chưa làm
├── components/             # Layout, TodoChecklist, DocumentIntegrityCheck, TranscriptViewer, SbtOwnershipCheck, ImportSbtGuide
└── pages/                  # Home ✅ · Admin ⏳ · IssuerPortal ⏳ · Portfolio ⏳ · Verifier ⏳
```

Mỗi trang đang hiển thị danh sách việc cần làm kèm người phụ trách — xóa `<TodoChecklist>` khi trang hoàn thiện. Tìm mọi việc còn lại: tìm `TODO(` trong VS Code.

## Quy ước

- **Gửi giao dịch:** `getRegistry(signer)` với signer từ MetaMask. **Chỉ đọc:** `getRegistry()` (RPC chỉ-đọc, không cần ví).
- **Không đặt bí mật** trong biến `VITE_*` — chúng bị nhúng vào bundle. Upload IPFS luôn đi qua backend.
- Hợp đồng đổi ABI → chạy `npm run export-abi` trong `blockchain/` rồi commit `src/contracts/`.
- Thông báo lỗi hiển thị cho người dùng bằng tiếng Việt; custom error của contract (VD `CredentialNoAlreadyUsed`) cần được dịch sang câu dễ hiểu.
