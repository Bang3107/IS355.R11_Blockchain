# 02 · Kiến trúc hệ thống

## 1. Tổng quan

```mermaid
flowchart LR
    subgraph Browser["Trình duyệt — React + ethers v6"]
        ADM["Quản trị"]
        ISS["Issuer Portal"]
        POR["User Portfolio"]
        VER["Verifier Tool"]
    end

    MM["MetaMask"]

    subgraph Chain["Ethereum — Hardhat local / Sepolia"]
        REG["CredentialRegistry<br/>(TC1)"]
        SBT["CredentialSBT<br/>ERC-721 + ERC-5192 (TC4)"]
    end

    subgraph Backend["Backend — FastAPI"]
        UPL["POST /api/ipfs/*"]
        API["GET /api/credentials · /api/ownership"]
    end

    IPFS[("Pinata / IPFS")]
    HR["Hệ thống HR / script"]

    ADM -- ký giao dịch --> MM
    ISS -- ký giao dịch --> MM
    MM --> REG
    REG -- "mintCredential()" --> SBT
    POR -- "eth_call" --> REG
    VER -- "eth_call, không cần ví" --> REG
    VER -- "checkOwnership()" --> SBT
    ISS -- "file + metadata" --> UPL
    UPL -- "JWT (chỉ ở server)" --> IPFS
    VER -- "tải file theo CID" --> IPFS
    HR --> API
    API -- Web3.py --> REG
```

| Thành phần | Công nghệ | Trách nhiệm | Thư mục |
| --- | --- | --- | --- |
| Smart contracts | Solidity 0.8.34, OpenZeppelin 5.6, Hardhat 3 | Nguồn sự thật: issuer, chứng chỉ, trạng thái, SBT | `blockchain/` |
| Frontend | React 19, Vite 8, TypeScript 7, ethers v6 | 3 portal + trang quản trị; băm/mã hóa dữ liệu ngay trên trình duyệt; ký giao dịch qua MetaMask | `frontend/` |
| Backend | FastAPI, Web3.py 8, httpx | Proxy upload Pinata (giữ JWT), validate metadata, API xác thực cho bên thứ ba | `backend/` |
| Lưu trữ file | IPFS qua Pinata | File bằng, bảng điểm đã mã hóa, metadata JSON | — |
| Lược đồ dùng chung | JSON Schema 2020-12 | Định dạng metadata chứng chỉ | `shared/` |

## 2. Dữ liệu nằm ở đâu

| Dữ liệu | Vị trí | Ai đọc được |
| --- | --- | --- |
| Số hiệu, tên văn bằng, loại, đơn vị cấp, người sở hữu (ví), ngày cấp/hết hạn, trạng thái thu hồi | **On-chain** (`CredentialRegistry`) | Mọi người |
| `citizenIdHash`, `gpaHash` = keccak256(salt ‖ giá trị) | On-chain | Mọi người, nhưng **không dò ngược được** khi không có salt |
| `documentHash` = SHA-256 file bằng | On-chain + metadata | Mọi người |
| File bằng tốt nghiệp (PDF/ảnh) | IPFS, công khai | Ai có `documentCID` |
| Bảng điểm | IPFS, **mã hóa AES-GCM** | Chỉ người có khóa (sinh viên, người được chia sẻ) |
| Metadata JSON (tên trường, ngành, năm tốt nghiệp, hash PDF...) | IPFS, công khai | Mọi người |
| Salt + khóa bảng điểm (“gói bí mật”) | Ngoài chuỗi: sinh viên giữ; chia sẻ qua phần `#fragment` của link | Sinh viên & nhà tuyển dụng được chia sẻ |
| CCCD, GPA dạng rõ | **Không lưu ở đâu** trong hệ thống | — |

## 3. Luồng nghiệp vụ

### 3.1. Định danh đơn vị phát hành

```mermaid
sequenceDiagram
    autonumber
    actor A as Quản trị
    participant FE as Trang Quản trị
    participant MM as MetaMask
    participant R as CredentialRegistry
    A->>FE: Nhập ví, tên, loại (Education/Enterprise), website
    FE->>MM: addIssuer(...)
    MM->>R: giao dịch đã ký (ví admin)
    R->>R: onlyRole(DEFAULT_ADMIN_ROLE) → lưu hồ sơ, cấp ISSUER_ROLE
    R-->>FE: IssuerAdded
```

### 3.2. Phát hành chứng chỉ (Issuer Portal)

```mermaid
sequenceDiagram
    autonumber
    actor T as Trường học
    participant FE as Issuer Portal
    participant BE as Backend
    participant P as Pinata / IPFS
    participant MM as MetaMask
    participant R as CredentialRegistry
    participant S as CredentialSBT
    T->>FE: Nhập thông tin SV, chọn file bằng + bảng điểm
    FE->>R: isCredentialNoUsed(số hiệu)? — eth_call
    FE->>FE: Sinh salt → băm CCCD, GPA · SHA-256 file bằng · mã hóa bảng điểm (AES-GCM)
    FE->>BE: POST /api/ipfs/file (bằng gốc, bảng điểm đã mã hóa)
    BE->>P: Upload (JWT) → CID
    FE->>BE: POST /api/ipfs/json (metadata)
    BE->>BE: Validate theo JSON Schema
    BE->>P: Upload → metadataCID
    T->>FE: Bấm “Ký xác nhận”
    FE->>MM: issueCredential(req)
    MM->>R: Giao dịch đã ký (ví trường)
    R->>R: Kiểm tra issuer tin cậy · số hiệu chưa dùng · loại chứng chỉ được phép
    R->>S: mintCredential(holder, id, metadataCID)
    S-->>R: Transfer + Locked
    R-->>FE: CredentialIssued(id, issuer, holder, ...)
    FE-->>T: tx hash + “Gói bí mật” (salt, khóa bảng điểm) để giao cho sinh viên
```

### 3.3. Sinh viên xem và chia sẻ (User Portfolio)

```mermaid
sequenceDiagram
    autonumber
    actor SV as Sinh viên
    participant FE as User Portfolio
    participant R as CredentialRegistry
    participant P as IPFS gateway
    SV->>FE: Kết nối MetaMask
    FE->>R: getCredentialsByHolder(ví) → getCredential(id) — eth_call
    FE->>P: Tải metadata, ảnh bằng
    SV->>FE: Nhập “Gói bí mật” nhận từ trường (lưu localStorage)
    FE-->>SV: Link + QR: /verify?no=…&holder=…#s=salt&k=khóa
```

### 3.4. Nhà tuyển dụng xác thực (Verifier Tool)

```mermaid
sequenceDiagram
    autonumber
    actor NTD as Nhà tuyển dụng
    participant VT as Verifier Tool
    participant R as CredentialRegistry
    participant S as CredentialSBT
    participant P as IPFS gateway
    NTD->>VT: Mở link / quét QR ứng viên gửi
    VT->>R: verifyCredential(số hiệu) — miễn phí, không cần ví
    R-->>VT: isValid, status, credential
    VT->>S: checkOwnership(ví ứng viên, tokenId)
    VT->>P: GET documentCID → file bằng gốc
    VT->>VT: SHA-256(file) == documentHash ?
    opt Link có salt / khóa
        NTD->>VT: Nhập số CCCD trên căn cước ứng viên
        VT->>VT: keccak256(salt ‖ "CCCD:" ‖ số) == citizenIdHash ?
        VT->>P: GET transcriptCID → giải mã AES-GCM → xem bảng điểm
    end
    VT-->>NTD: HỢP LỆ / ĐÃ THU HỒI / HẾT HẠN / KHÔNG TỒN TẠI
```

### 3.5. Thu hồi

Issuer chọn chứng chỉ trong tab “Đã phát hành” → nhập lý do → `revokeCredential(id, reason)`. Từ block đó, `verifyCredential` trả về `Revoked` kèm lý do; SBT vẫn nằm trong ví sinh viên làm lịch sử nhưng không còn giá trị xác thực.

## 4. Môi trường

| Môi trường | Chain | chainId | RPC | Dùng khi |
| --- | --- | --- | --- | --- |
| Local | Hardhat node | 31337 | `http://127.0.0.1:8545` | Phát triển, test, demo dự phòng |
| Testnet | Sepolia | 11155111 | Alchemy / Infura / `ethereum-sepolia-rpc.publicnode.com` | Demo chính thức, Etherscan |

Frontend chọn chain bằng `VITE_CHAIN_ID`; backend bằng `CHAIN_ID`. Địa chỉ hợp đồng theo chain được script deploy ghi vào `frontend/src/contracts/deployments.json` và `backend/app/contracts/deployments.json`.

## 5. API backend

| Method | Path | Mô tả |
| --- | --- | --- |
| GET | `/api/health` | Trạng thái, chainId, địa chỉ hợp đồng, kết nối RPC |
| POST | `/api/ipfs/file` | Upload file (multipart) → `{cid, size, sha256, gatewayUrl}` |
| POST | `/api/ipfs/json` | Validate + upload metadata → `{cid, ...}` |
| GET | `/api/credentials/{credentialNo}/verify` | Kết quả xác thực + thông tin issuer + block kiểm tra |
| GET | `/api/holders/{address}/credentials` | Danh sách chứng chỉ của ví |
| GET | `/api/ownership?holder=&tokenId=` | `checkOwnership` |

Chi tiết request/response: Swagger tại `http://localhost:8000/docs` khi chạy backend.

## 6. Cấu trúc repo

```text
IS355.R11_Blockchain/
├── blockchain/      # Hardhat 3: contracts, test, scripts deploy/seed/verify
├── frontend/        # React + Vite: Issuer Portal, Portfolio, Verifier, Quản trị
├── backend/         # FastAPI + Web3.py: proxy Pinata, API xác thực, CLI
├── shared/          # JSON Schema metadata + ví dụ
├── docs/            # Phân tích, thiết kế, kế hoạch, demo, chi phí, đề cương báo cáo
└── .github/         # CI, mẫu PR/issue
```
