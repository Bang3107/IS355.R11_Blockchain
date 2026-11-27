# frontend/ — Issuer Portal · User Portfolio · Verifier Tool

React 19 + Vite 8 + TypeScript 7 + ethers v6, kết nối MetaMask. Đủ 5 trang cho 4 vai trò: Quản trị, Issuer Portal (đơn vị phát hành), User Portfolio (người học), Verifier Tool (nhà tuyển dụng, không cần ví). Hướng dẫn từng màn hình: [Phụ lục B](../docs/bao-cao/phu-luc-b-huong-dan-su-dung.md).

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
│   ├── wallet.ts           # ✅ kết nối MetaMask, đổi/thêm mạng, useWallet() + requireSigner()
│   ├── tx.ts               # ✅ useTx(): gửi giao dịch, theo dõi chờ ký → chờ xác nhận → thành công/lỗi
│   ├── errors.ts           # ✅ contractErrorMessage(): custom error / lỗi ví / RPC → câu tiếng Việt
│   ├── format.ts           # ✅ normalizeCredentialNo(), formatDate(), normalizeWebsite(), safeHttpUrl()
│   ├── share.ts            # ✅ buildShareLink() / parseShareLink(): link/QR chia sẻ, salt + khóa chỉ nằm ở fragment #
│   ├── crypto.ts           # ✅ salt, băm CCCD/GPA, SHA-256 file, kiểm tra toàn vẹn, AES-GCM
│   ├── ipfs.ts             # ✅ upload qua backend, tải theo CID, Retrieve + so SHA-256
│   ├── metadata.ts         # ✅ dựng metadata JSON theo shared/schemas
│   ├── issuance.ts         # ✅ prepareIssuance(): băm → mã hóa → upload IPFS → IssueRequest + gói bí mật
│   ├── issuerPortal.ts     # ✅ form phát hành: kiểm tra dữ liệu, chuyển sang prepareIssuance(), credentialId từ event, gói bí mật
│   ├── sbt.ts              # ✅ verifySbtOwnership(), buildSbtImportInfo(), watchSbtInMetaMask()
│   ├── portfolio.ts        # ✅ Portfolio: đọc/kiểm tra gói bí mật, lưu localStorage theo mạng, tóm tắt trạng thái
│   ├── verifier.ts         # ✅ Verifier: đọc link chia sẻ, phân loại nội dung QR, câu kết luận theo trạng thái
│   └── theme.ts            # ✅ chế độ sáng / tối
├── components/             # Layout (menu), WalletProvider + WalletButton, ThemeToggle, TxStatus, AddressLink, QrScanner, SecretBundlePanel (QR + JSON gói bí mật), DocumentIntegrityCheck, TranscriptViewer, PersonalDataCheck, SbtOwnershipCheck, ImportSbtGuide
└── pages/                  # Home ✅ · Admin ✅ · IssuerPortal ✅ · Portfolio ✅ · Verifier ✅
```

Luồng chính: Issuer Portal phát hành → giao **gói bí mật** (QR / JSON) cho người học → Portfolio nhập gói, tạo link + QR chia sẻ → Verifier mở link là xác thực ngay, đối chiếu CCCD/GPA và xem bảng điểm nếu link kèm salt/khóa. Trang Issuer Portal và Portfolio được tách chunk riêng (`lazy`) để Verifier — thường mở trên điện thoại — tải nhanh.

## Quy ước

- **Gửi giao dịch:** `tx.run("Nhãn", () => getRegistry(wallet.requireSigner()).hàm(...))` với `const tx = useTx()`, hiển thị bằng `<TxStatus state={tx.state} />` — tự báo lỗi tiếng Việt nếu chưa kết nối / sai mạng / hợp đồng từ chối. Mẫu: `pages/AdminPage.tsx`. **Chỉ đọc:** `getRegistry()` (RPC chỉ-đọc, không cần ví).
- **Số hiệu chứng chỉ:** luôn qua `normalizeCredentialNo()` (trim + viết hoa…) trước khi ghi lên chain **và** trước khi tra cứu — hợp đồng so khớp từng byte.
- **Không đặt bí mật** trong biến `VITE_*` — chúng bị nhúng vào bundle. Upload IPFS luôn đi qua backend.
- Hợp đồng đổi ABI → chạy `npm run export-abi` trong `blockchain/` rồi commit `src/contracts/`.
- Thông báo lỗi hiển thị cho người dùng bằng tiếng Việt: bọc mọi lỗi gọi hợp đồng bằng `contractErrorMessage(err)` (đã dịch đủ custom error của 2 hợp đồng, kể cả AccessControl / ERC-721).
- Dữ liệu on-chain gắn vào `href` (VD website issuer) phải qua `safeHttpUrl()` để chặn `javascript:`.
