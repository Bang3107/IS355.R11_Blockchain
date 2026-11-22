# blockchain/ — Smart contracts (Hardhat 3)

Hai hợp đồng Solidity của VeriCred, viết trên **Hardhat 3 + OpenZeppelin 5.6 + Solidity 0.8.34**:

| Hợp đồng | Vai trò | Tiêu chí |
| --- | --- | --- |
| [`CredentialRegistry.sol`](contracts/CredentialRegistry.sol) | Danh sách issuer tin cậy, vòng đời chứng chỉ: `issueCredential`, `revokeCredential`, `verifyCredential` | TC1 |
| [`CredentialSBT.sol`](contracts/CredentialSBT.sol) | Soulbound Token ERC-721 + ERC-5192 (không thể chuyển nhượng): `mintCredential`, `checkOwnership` | TC4 |

Thiết kế chi tiết: [docs/03-thiet-ke-smart-contract.md](../docs/03-thiet-ke-smart-contract.md).

## Cài đặt

Yêu cầu Node.js ≥ 22.

```bash
cd blockchain
npm install
npm test            # 32 test (mocha + ethers + chai)
npm run test:gas    # kèm bảng thống kê gas
npm run coverage    # độ phủ (hiện 100% line/statement), HTML ở coverage/html
```

## Chạy local (3 terminal)

```bash
# Terminal 1 — blockchain cục bộ, chainId 31337, 20 ví có sẵn 10.000 ETH
npm run node

# Terminal 2 — deploy + tạo dữ liệu mẫu
npm run deploy:local   # deploy 2 hợp đồng, cấp MINTER_ROLE, xuất ABI + địa chỉ cho frontend/backend
npm run seed:local     # thêm 2 issuer + 2 chứng chỉ mẫu (CID giữ chỗ) cho ví Account #3
```

Trên node mới khởi động, địa chỉ luôn cố định:

| Hợp đồng | Địa chỉ (localhost) |
| --- | --- |
| CredentialSBT | `0x5FbDB2315678afecb367f032d93F642f64180aa3` |
| CredentialRegistry | `0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512` |

Vai trò các ví mẫu (private key in ra ở terminal 1 khi chạy `npm run node`):

| Account | Vai trò trong seed | Địa chỉ |
| --- | --- | --- |
| #0 | Admin hệ thống (deployer) | `0xf39F…2266` |
| #1 | Trường ĐH (Education) | `0x7099…79C8` |
| #2 | Công ty ABC (Enterprise) | `0x3C44…93BC` |
| #3 | Sinh viên (holder) | `0x90F7…b906` |

**MetaMask với mạng local:** thêm mạng *RPC `http://127.0.0.1:8545`, Chain ID `31337`, ký hiệu ETH*, rồi import private key các account cần dùng. Mỗi lần khởi động lại `npm run node`, vào *Settings → Advanced → Clear activity tab data* để MetaMask reset nonce.

> ⚠️ Private key của Hardhat node là công khai trên Internet — chỉ dùng cho mạng local, không bao giờ gửi tài sản thật vào các ví này.

## Deploy lên Sepolia (dùng khi demo)

1. Tạo ví **chỉ dùng cho testnet**, xin Sepolia ETH từ faucet (Google Cloud Web3 Faucet, Alchemy, Infura...). Deploy + thao tác demo cần khoảng 0,05 ETH.
2. Lấy RPC URL (Alchemy/Infura) và Etherscan API key.
3. Khai báo bí mật — chọn **1 trong 2** cách:
   ```bash
   # Cách 1 (khuyến nghị): keystore mã hóa của Hardhat
   npx hardhat keystore set SEPOLIA_RPC_URL
   npx hardhat keystore set SEPOLIA_PRIVATE_KEY
   npx hardhat keystore set ETHERSCAN_API_KEY

   # Cách 2: file .env (đã gitignore)
   cp .env.example .env   # rồi điền giá trị
   ```
4. Deploy và verify:
   ```bash
   npm run deploy:sepolia
   npm run verify:sepolia
   ```
5. Commit các file địa chỉ mới: `blockchain/deployments/sepolia.json`, `frontend/src/contracts/deployments.json`, `backend/app/contracts/deployments.json` (mục `11155111`).

## Kiểm thử trên testnet (`npm run e2e:sepolia`)

Minh chứng “triển khai và kiểm thử thành công trên testnet” của rubric tiêu chí 1. Script `scripts/e2e-testnet.ts` chạy 29–31 test case trên hợp đồng **đã deploy**: thêm, gỡ đơn vị phát hành, phát hành, xác thực, thu hồi, Soulbound Token và mọi ràng buộc (sai quyền, trùng số hiệu, sai loại, hết hạn, thiếu trường bắt buộc). Kết quả ghi vào [`docs/10-test-case-e2e.md`](../docs/10-test-case-e2e.md), mỗi giao dịch có link Etherscan.

- Cần ví có `DEFAULT_ADMIN_ROLE`, khai báo giống bước deploy (keystore hoặc `.env`), còn ít nhất 0,003 Sepolia ETH.
- Chỉ gửi 4–6 giao dịch, khoảng 1 triệu gas. Các ca bị chặn mô phỏng bằng `eth_call` từ ví ngẫu nhiên nên không tốn gas.
- Dữ liệu thử nghiệm gắn nhãn “[Kiểm thử E2E]”, số hiệu `E2E-…`. Chứng chỉ thử bị thu hồi và doanh nghiệp thử bị gỡ quyền ngay trong bộ test.
- Nên thử trước trên local: `npm run node`, sau đó `npm run deploy:local` và `npm run e2e:local` (kết quả ghi ra thư mục tạm).

```bash
npm run e2e:sepolia   # rồi commit docs/10-test-case-e2e.md
```

## Script

| Lệnh | Mô tả |
| --- | --- |
| `npm run build` | Compile hợp đồng |
| `npm run export-abi` | Chỉ xuất lại ABI sang frontend/backend (sau khi sửa contract) |
| `npm run deploy:local` / `deploy:sepolia` | Deploy + cấp `MINTER_ROLE` + xuất ABI & địa chỉ |
| `npm run seed:local` / `seed:sepolia` | Dữ liệu mẫu trên node local / Sepolia (tự upload IPFS nếu có `PINATA_JWT`) |
| `npm run verify:sepolia` | Verify mã nguồn trên Etherscan (đọc `deployments/sepolia.json`) |
| `npm run e2e:local` / `e2e:sepolia` | Bộ test case end-to-end trên hợp đồng đã deploy → `docs/10-test-case-e2e.md` (Sepolia) |

Kết quả deploy được ghi vào:

```text
blockchain/deployments/<network>.json      # bản ghi đầy đủ (localhost.json bị gitignore)
frontend/src/contracts/{abi/*.json, deployments.json}
backend/app/contracts/{abi/*.json, deployments.json}
```

## Gas đo được (`npm run test:gas`)

| Hàm | Gas (trung vị) | Ghi chú |
| --- | ---: | --- |
| `issueCredential` | ~725.000 | Gồm lưu 13 slot dữ liệu + mint SBT (~142.000) |
| `revokeCredential` | ~74.000 – 119.000 | Tùy độ dài lý do |
| `addIssuer` | ~170.000 | |
| `verifyCredential`, `checkOwnership` | 0 | Hàm `view`, gọi qua `eth_call` — miễn phí |
| Deploy `CredentialRegistry` | 2.277.244 | Một lần |
| Deploy `CredentialSBT` | 1.404.715 | Một lần |

Phân tích chi phí: [docs/07-phan-tich-chi-phi.md](../docs/07-phan-tich-chi-phi.md).

## Cấu trúc

```text
blockchain/
├── contracts/
│   ├── CredentialRegistry.sol      # TC1
│   ├── CredentialSBT.sol           # TC4
│   └── interfaces/
│       ├── ICredentialSBT.sol
│       └── IERC5192.sol
├── scripts/
│   ├── deploy.ts  seed.ts  verify.ts  export-abi.ts
│   └── lib/deployments.ts          # ghi/đọc địa chỉ + xuất ABI
├── test/
│   ├── CredentialRegistry.ts       # 22 test: phân quyền, duy nhất, issue/revoke/verify
│   ├── CredentialSBT.ts            # 10 test: soulbound, mint, checkOwnership, ERC-165
│   └── helpers.ts                  # fixture + lược đồ băm dùng chung
├── deployments/                    # sepolia.json (commit) · localhost.json (bỏ qua)
└── hardhat.config.ts
```
