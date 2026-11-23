# Phụ lục A. Cài đặt môi trường, triển khai Sepolia và Verify Etherscan

> Phụ trách: **Thái Văn Vũ** · Theo [`docs/08`](../08-de-cuong-bao-cao.md) và [`blockchain/README.md`](../../blockchain/README.md).

## A.1. Yêu cầu môi trường và cài đặt cục bộ (Local)

Hệ thống yêu cầu **Node.js ≥ 22**, **Python ≥ 3.11** (nhóm sử dụng Python 3.13 / 3.12), Git và tiện ích **MetaMask** trên trình duyệt.

```bash
# 1. Cài đặt & chạy nút mạng blockchain cục bộ (Hardhat EDR, chainId 31337)
cd blockchain
npm install
npm test                 # Chạy 32 unit test smart contract
npm run node             # Giữ terminal 1 chạy node cục bộ tại http://127.0.0.1:8545

# Terminal 2: Deploy hợp đồng & tạo dữ liệu mẫu trên mạng local
cd blockchain
npm run deploy:local     # Deploy CredentialSBT + CredentialRegistry, cấp MINTER_ROLE, xuất ABI & deployments.json
npm run seed:local       # Thêm 2 issuer mẫu và 2 chứng chỉ mẫu

# 2. Cài đặt & chạy Backend (FastAPI + Web3.py)
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1    # Trên Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env          # Điền PINATA_JWT, RPC_URL, CHAIN_ID
uvicorn app.main:app --reload # Tài liệu Swagger UI tại http://localhost:8000/docs

# 3. Cài đặt & chạy Frontend (React + Vite)
cd frontend
npm install
cp .env.example .env.local
npm run dev                   # Giao diện người dùng tại http://localhost:5173
```

## A.2. Bảo mật bí mật & Triển khai lên Ethereum Sepolia (`chainId 11155111`)

Repository dự án đặt ở chế độ công khai nên toàn bộ khóa riêng (`SEPOLIA_PRIVATE_KEY`), URL nhà cung cấp RPC (`SEPOLIA_RPC_URL`), `ETHERSCAN_API_KEY` và `PINATA_JWT` **không bao giờ được commit** lên Git (được bảo vệ bởi `.gitignore`). Nhóm sử dụng hoặc cơ chế keystore mã hóa của Hardhat 3 hoặc tệp `.env` cục bộ:

```bash
# Khai báo an toàn bằng Hardhat Keystore (hoặc điền vào blockchain/.env)
cd blockchain
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npx hardhat keystore set ETHERSCAN_API_KEY

# Triển khai hợp đồng, xác minh mã nguồn Etherscan và nạp dữ liệu mẫu thật lên IPFS
npm run deploy:sepolia
npm run verify:sepolia
npm run seed:sepolia
```

Lệnh `deploy:sepolia` tự động thực hiện 3 bước liên hoàn: triển khai `CredentialSBT(deployer)` → triển khai `CredentialRegistry(deployer, sbtAddress)` → gọi `sbt.grantRole(MINTER_ROLE, registryAddress)` và ghi đồng bộ địa chỉ kèm ABI sang cả `frontend/src/contracts/` và `backend/app/contracts/`.

## A.3. Kết quả triển khai và xác minh công khai trên Sepolia Etherscan

| Thành phần | Địa chỉ hợp đồng / Block triển khai | Trạng thái Verify | Liên kết Etherscan công khai |
| --- | --- | :---: | --- |
| **`CredentialSBT`** (TC4) | `0x569A64b4C0dbCab8BC229eF25BCfeF869Ea40B11` *(block `12148221`)* | ✅ Verified | [`sepolia.etherscan.io/address/0x569A…0B11#code`](https://sepolia.etherscan.io/address/0x569A64b4C0dbCab8BC229eF25BCfeF869Ea40B11#code) |
| **`CredentialRegistry`** (TC1) | `0xc71Dc18Ee6c77384cBbfd7Cf77A8554803FAeA72` *(block `12148222`)* | ✅ Verified | [`sepolia.etherscan.io/address/0xc71D…eA72#code`](https://sepolia.etherscan.io/address/0xc71Dc18Ee6c77384cBbfd7Cf77A8554803FAeA72#code) |
| Ví Deployer / Admin ban đầu | `0x6b00fA37a9cAFaEdebE082b2Fb180D89581fCa08` | — | [`0x6b00…fCa08`](https://sepolia.etherscan.io/address/0x6b00fA37a9cAFaEdebE082b2Fb180D89581fCa08) |
| Ví Admin bổ sung (Nhóm trưởng) | `0xe1fC1b16ffdEbf7854dCd1d87167B33dDD58deFB` *(block `12167051`)* | — | [`Tx 0x5d02…62cb`](https://sepolia.etherscan.io/tx/0x5d02088e8a798c0cbfc387b0ca318a8cad8c0ea4a1da685f94197e83092962cb) |

*Bảng A.1: Địa chỉ các hợp đồng và giao dịch nền tảng đã triển khai trên mạng Ethereum Sepolia (`chainId 11155111`).*
