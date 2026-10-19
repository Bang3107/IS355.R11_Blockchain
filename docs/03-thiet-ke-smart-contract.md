# 03 · Thiết kế smart contract

Mã nguồn: [`blockchain/contracts/`](../blockchain/contracts/) · Solidity 0.8.34 · OpenZeppelin Contracts 5.6.1 · EVM target `cancun`.

## 1. Hai hợp đồng và quan hệ

```mermaid
classDiagram
    direction LR
    class CredentialRegistry {
        +bytes32 ISSUER_ROLE
        +ICredentialSBT credentialSBT
        +uint256 totalCredentials
        +addIssuer(account, name, issuerType, website)
        +removeIssuer(account)
        +isTrustedIssuer(account) bool
        +issueCredential(IssueRequest req) uint256
        +revokeCredential(credentialId, reason)
        +verifyCredential(credentialNo)
        +getCredential(credentialId) Credential
        +getCredentialsByHolder(holder) uint256[]
        +getCredentialsByIssuer(issuer) uint256[]
        +isCredentialNoUsed(credentialNo) bool
    }
    class CredentialSBT {
        +bytes32 MINTER_ROLE
        +mintCredential(to, tokenId, metadataCID)
        +checkOwnership(holder, tokenId) bool
        +locked(tokenId) bool
        +tokenURI(tokenId) string
    }
    class ICredentialSBT {
        <<interface>>
    }
    class IERC5192 {
        <<interface>>
    }
    class AccessControl
    class ERC721URIStorage
    CredentialRegistry --|> AccessControl
    CredentialSBT --|> ERC721URIStorage
    CredentialSBT --|> AccessControl
    CredentialSBT ..|> ICredentialSBT
    CredentialSBT ..|> IERC5192
    CredentialRegistry --> ICredentialSBT : mintCredential()
```

| Hợp đồng | Tiêu chí | Trách nhiệm |
| --- | --- | --- |
| `CredentialRegistry` | TC1 | Danh sách issuer tin cậy; lưu chứng chỉ; phát hành / thu hồi / xác thực; đảm bảo 2 ràng buộc logic |
| `CredentialSBT` | TC4 | NFT ERC-721 không chuyển nhượng (ERC-5192); chỉ Registry được mint (`MINTER_ROLE`) |

Triển khai: deploy `CredentialSBT(admin)` → deploy `CredentialRegistry(admin, sbt)` → `sbt.grantRole(MINTER_ROLE, registry)` (script [`deploy.ts`](../blockchain/scripts/deploy.ts)).

## 2. Lược đồ dữ liệu “Chứng chỉ”

Đề bài yêu cầu tối thiểu **Tên, Loại, Đơn vị cấp, Ngày cấp** — tương ứng `title`, `credentialType`, `issuer`, `issuedAt`.

### `struct Credential`

| Field | Kiểu | Ý nghĩa |
| --- | --- | --- |
| `id` | `uint256` | Mã nội bộ, chạy từ 1; **= tokenId của SBT** |
| `credentialNo` | `string` | Số hiệu bằng/chứng chỉ — mã nhà tuyển dụng dùng để xác thực, **duy nhất** |
| `title` | `string` | **Tên** văn bằng, VD “Bằng Kỹ sư Hệ thống thông tin” |
| `credentialType` | `CredentialType` | **Loại**: `Degree` / `Certificate` / `WorkExperience` |
| `issuer` | `address` | **Đơn vị cấp** (ví); thông tin chi tiết ở `getIssuer()` |
| `holder` | `address` | Ví người sở hữu |
| `issuedAt` | `uint64` | **Ngày cấp** — thời điểm ghi nhận on-chain (ngày ký trên bằng nằm trong metadata) |
| `expiresAt` | `uint64` | Hết hạn (0 = vô thời hạn), dùng cho chứng chỉ có thời hạn |
| `revokedAt`, `revoked`, `revocationReason` | | Trạng thái thu hồi |
| `citizenIdHash` | `bytes32` | keccak256(salt ‖ `"CCCD:"` ‖ số CCCD) — bắt buộc |
| `gpaHash` | `bytes32` | keccak256(salt ‖ `"GPA:"` ‖ GPA) — `0x0` nếu không áp dụng |
| `documentHash` | `bytes32` | SHA-256 file bằng gốc |
| `documentCID` | `string` | CID file bằng trên IPFS (để **Retrieve**) |
| `transcriptCID` | `string` | CID bảng điểm đã mã hóa (có thể rỗng) |
| `metadataCID` | `string` | CID metadata JSON = `tokenURI` của SBT |

Thứ tự field được sắp để các field nhỏ (`credentialType` + `issuer`, `holder` + `issuedAt`, `expiresAt` + `revokedAt` + `revoked`) dùng chung storage slot.

### `struct Issuer`

| Field | Kiểu | Ý nghĩa |
| --- | --- | --- |
| `name` | `string` | Tên đơn vị |
| `issuerType` | `IssuerType` | `Education` (cơ sở giáo dục) / `Enterprise` (doanh nghiệp) |
| `website` | `string` | Thông tin để đối chiếu ngoài chuỗi |
| `active` | `bool` | Đang được phép phát hành |
| `registeredAt` | `uint64` | Thời điểm (kích hoạt) đăng ký |

### Enum

| Enum | Giá trị |
| --- | --- |
| `IssuerType` | `0 Education` · `1 Enterprise` |
| `CredentialType` | `0 Degree` · `1 Certificate` · `2 WorkExperience` |
| `CredentialStatus` | `0 NotFound` · `1 Valid` · `2 Revoked` · `3 Expired` |

## 3. Nghiệp vụ

| Hàm | Ai gọi | Mô tả | Sự kiện | Lỗi chính |
| --- | --- | --- | --- | --- |
| `addIssuer` | Admin | Định danh ví là trường/doanh nghiệp, cấp `ISSUER_ROLE` (gọi lại cho issuer đã gỡ = kích hoạt lại) | `IssuerAdded` | `IssuerAlreadyActive`, `InvalidAddress`, `MissingField` |
| `removeIssuer` | Admin | Gỡ quyền phát hành | `IssuerRemoved` | `IssuerNotActive` |
| **`issueCredential`** | Issuer tin cậy | Validate → lưu chứng chỉ → mint SBT vào ví người học (1 giao dịch) | `CredentialIssued`, `Transfer`, `Locked` | `NotTrustedIssuer`, `CredentialNoAlreadyUsed`, `CredentialTypeNotAllowed`, `MissingField`, `InvalidExpiry` |
| **`revokeCredential`** | Issuer đã cấp | Thu hồi kèm lý do; không burn SBT | `CredentialRevoked` | `NotCredentialIssuer`, `CredentialAlreadyRevoked`, `CredentialNotFound` |
| **`verifyCredential`** | Bất kỳ ai (`view`) | `(isValid, status, credential)` theo số hiệu | — | — |
| **`mintCredential`** | Chỉ Registry | Mint SBT `tokenId` cho `to`, `tokenURI = ipfs://metadataCID` | `Transfer`, `Locked` | `AccessControlUnauthorizedAccount`, `TokenAlreadyMinted` |
| **`checkOwnership`** | Bất kỳ ai (`view`) | Ví có nắm giữ token không (false nếu token không tồn tại) | — | — |

Truy vấn phụ: `getCredential`, `getCredentialStatus`, `getCredentialIdByNo`, `isCredentialNoUsed`, `getCredentialsByHolder`, `getCredentialsByIssuer`, `getIssuer`, `getIssuerAccounts`, `isTrustedIssuer`, `totalCredentials`.

### Vòng đời chứng chỉ

```mermaid
stateDiagram-v2
    [*] --> Valid: issueCredential()
    Valid --> Revoked: revokeCredential()
    Valid --> Expired: block.timestamp ≥ expiresAt
    Expired --> Revoked: revokeCredential()
    Revoked --> [*]
```

`verifyCredential` ưu tiên `Revoked` trước `Expired`. `NotFound` là kết quả cho số hiệu chưa từng đăng ký.

## 4. Hai ràng buộc logic

### 4.1. Phân quyền (Access Control)

- Dùng `AccessControl` của OpenZeppelin: `DEFAULT_ADMIN_ROLE` (ví deploy) quản lý issuer; `ISSUER_ROLE` cho issuer.
- `isTrustedIssuer(a) = issuers[a].active && hasRole(ISSUER_ROLE, a)` — phải có **cả** role và hồ sơ đang active. Admin lỡ `grantRole(ISSUER_ROLE)` trực tiếp mà không qua `addIssuer` thì ví đó vẫn không phát hành được.
- Loại issuer giới hạn loại chứng chỉ (`_isTypeAllowed`):

  | | Degree | Certificate | WorkExperience |
  | --- | :---: | :---: | :---: |
  | Education | ✅ | ✅ | ❌ |
  | Enterprise | ❌ | ✅ | ✅ |

- Chỉ **issuer đã cấp** mới thu hồi được chứng chỉ đó (admin, issuer khác, người học đều bị chặn).
- Chỉ `CredentialRegistry` có `MINTER_ROLE` trên SBT → issuer không thể mint SBT “ngoài sổ”.

### 4.2. Tính duy nhất

- `mapping(bytes32 credentialNoHash => uint256 credentialId)` với `credentialNoHash = keccak256(bytes(credentialNo))`.
- Số hiệu đã tồn tại → revert `CredentialNoAlreadyUsed(credentialNo)`, kể cả khi issuer khác đăng ký.
- So khớp theo **byte chính xác** → frontend phải chuẩn hóa trước khi gửi (trim, viết hoa). Khuyến nghị số hiệu có tiền tố mã đơn vị: `UIT-2026-HTTT-000123`.

## 5. Cơ chế Soulbound

| Kỹ thuật | Hiện thực |
| --- | --- |
| Chặn transfer | Override `_update(to, tokenId, auth)` — hook mà mọi mint/transfer/burn của ERC-721 (OZ v5) đều đi qua: `from != 0 && to != 0` → `SoulboundTransferBlocked` |
| Chặn approve | `approve`, `setApprovalForAll` luôn revert `SoulboundApprovalBlocked` |
| Chuẩn ERC-5192 | `locked(tokenId)` luôn `true` (revert nếu token không tồn tại); phát `Locked(tokenId)` khi mint |
| ERC-165 | `supportsInterface`: ERC-721 `0x80ac58cd`, Metadata `0x5b5e139f`, ERC-4906 `0x49064906`, **ERC-5192 `0xb45a3c0e`**, AccessControl `0x7965db0b` |
| Metadata | `tokenURI = "ipfs://" + metadataCID` → MetaMask đọc tên, ảnh, thuộc tính từ IPFS |

## 6. Quyết định thiết kế

| Quyết định | Lý do |
| --- | --- |
| 2 hợp đồng thay vì 1 | Khớp TC1/TC4, “triển khai token” độc lập, mỗi phần có người phụ trách riêng |
| `tokenId = credentialId` | Tra cứu 2 chiều không cần mapping phụ |
| Mint tự động trong `issueCredential` | 1 giao dịch, sinh viên không cần ETH; dữ liệu và token luôn nhất quán |
| Thu hồi không burn | Giữ lịch sử; trạng thái hiệu lực do Registry quyết định |
| Danh sách id theo holder/issuer lưu on-chain | Portfolio/Issuer Portal đọc bằng 1 lời gọi, không phụ thuộc indexer sự kiện |
| `IssueRequest` dạng struct | Tránh lỗi “stack too deep” khi truyền 11 tham số |
| Custom error thay cho `require` chuỗi | Rẻ gas hơn, frontend dịch sang thông báo tiếng Việt theo tên lỗi |

## 7. An toàn & giới hạn

- **Checks-effects-interactions:** `issueCredential` ghi xong toàn bộ trạng thái rồi mới gọi `mintCredential`; SBT dùng `_mint` (không callback `onERC721Received`) → không có bề mặt reentrancy.
- Hợp đồng không nhận/giữ ETH.
- **Khóa admin là điểm tập trung:** mất/lộ khóa admin = mất quyền quản trị issuer. Thực tế nên dùng ví đa chữ ký (Safe) và có quy trình xác minh issuer ngoài chuỗi.
- **Tranh chấp số hiệu:** issuer tin cậy có thể “chiếm trước” số hiệu của đơn vị khác → giảm thiểu bằng quy ước tiền tố mã đơn vị; nâng cấp sau: khóa duy nhất theo cặp `(issuer, credentialNo)`.
- **Dữ liệu on-chain là vĩnh viễn:** chỉ đưa lên dữ liệu đã băm/công khai được; tên người học nằm trong metadata IPFS (công khai), không nằm trong contract.
- Chuỗi dài (`title`, CID, lý do) làm tăng gas — frontend nên giới hạn độ dài nhập.

## 8. Kiểm thử

32 test (mocha + ethers + chai) — `npm test` trong `blockchain/`; độ phủ **100% line / 100% statement** cho cả 2 hợp đồng (`npm run coverage`).

| Nhóm | Nội dung chính |
| --- | --- |
| Constructor | Từ chối địa chỉ 0 |
| Access control | Admin thêm/gỡ issuer; ví khác bị chặn; không trùng; kích hoạt lại không nhân đôi danh sách |
| `issueCredential` | Lưu đủ dữ liệu, phát sự kiện, mint SBT; ví lạ / issuer đã gỡ bị chặn; trùng số hiệu (kể cả khác issuer); ma trận loại issuer × loại chứng chỉ; thiếu field; ngày hết hạn quá khứ |
| `revokeCredential` | Thu hồi + lý do; chỉ issuer gốc; không thu hồi 2 lần; issuer đã gỡ vẫn thu hồi được |
| `verifyCredential` | NotFound / Valid / Expired (tua thời gian) / Revoked; test vector băm CCCD-GPA |
| SBT | ERC-165, chỉ MINTER mint, `Locked`, chặn transfer/safeTransfer/approve, `checkOwnership`, `locked()` |

## 9. Gas (Hardhat EDR, optimizer 200 runs)

| Thao tác | Gas |
| --- | ---: |
| `issueCredential` (gồm mint SBT) | 639.473 – 745.024 (trung vị ~725.000) |
| `revokeCredential` | 74.200 – 119.142 |
| `addIssuer` | 67.398 – 212.602 |
| `removeIssuer` | 33.334 |
| `verifyCredential`, `checkOwnership` | 0 (view, `eth_call`) |
| Deploy `CredentialRegistry` / `CredentialSBT` | 2.277.244 / 1.404.715 |

Quy đổi ra tiền: [07-phan-tich-chi-phi.md](07-phan-tich-chi-phi.md).
