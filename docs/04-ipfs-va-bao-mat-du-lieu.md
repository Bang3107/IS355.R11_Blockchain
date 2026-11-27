# 04 · IPFS & bảo mật dữ liệu

Tài liệu đặc tả cho Tiêu chí 3 (IPFS) và yêu cầu “mã hóa” của Tiêu chí 2. Mọi phần của hệ thống (contract test, frontend, backend) phải cho ra **cùng một kết quả băm** — xem test vector ở mục 3.4.

## 1. Ba loại dữ liệu trên IPFS

| Dữ liệu | Định dạng | Công khai? | Lưu on-chain | Ghi chú |
| --- | --- | --- | --- | --- |
| Bằng tốt nghiệp / chứng chỉ gốc | PDF, PNG, JPG | Công khai | `documentCID`, `documentHash` (SHA-256) | Nhà tuyển dụng **Retrieve** theo CID trong contract |
| Bảng điểm chi tiết | PDF → **mã hóa AES-GCM-256** | Chỉ người có khóa | `transcriptCID` | Có GPA → không để công khai |
| Metadata JSON | JSON theo [lược đồ](../shared/schemas/credential-metadata.schema.json) | Công khai | `metadataCID` (= `tokenURI` của SBT) | Tên trường, ngành, năm tốt nghiệp, hash file PDF |

## 2. Metadata JSON

Lược đồ: [`shared/schemas/credential-metadata.schema.json`](../shared/schemas/credential-metadata.schema.json) · Ví dụ: [bằng tốt nghiệp](../shared/examples/metadata.degree.example.json), [kinh nghiệm làm việc](../shared/examples/metadata.work-experience.example.json).

- Phần gốc theo chuẩn metadata ERC-721 (`name`, `description`, `image`, `attributes`) → MetaMask hiển thị được NFT.
- Phần `credential` chứa đủ thông tin đề bài yêu cầu:

  | Đề bài yêu cầu | Trường trong metadata |
  | --- | --- |
  | Tên trường | `credential.program.institution` (và `credential.issuer.name`) |
  | Ngành học | `credential.program.major` |
  | Năm tốt nghiệp | `credential.program.graduationYear` |
  | Mã hash của file PDF | `credential.document.sha256` |

- `additionalProperties: false` ở mọi cấp → backend **từ chối** metadata có trường lạ như `citizenId`, `gpa` (chống lỡ tay làm lộ dữ liệu). Có test cho việc này trong `backend/tests/test_metadata.py`.

## 3. Băm dữ liệu cá nhân (CCCD, GPA)

### 3.1. Vì sao phải có salt

Số CCCD có 12 chữ số theo cấu trúc *mã tỉnh (3) + mã thế kỷ & giới tính (1) + năm sinh (2) + số ngẫu nhiên (6)*. Kẻ tấn công biết quê quán và năm sinh của sinh viên chỉ cần thử **10⁶** khả năng — máy tính thường băm keccak256 hết trong chưa tới 1 giây. GPA còn ít khả năng hơn (vài trăm giá trị). Vì vậy băm trơn `keccak256(cccd)` **không bảo vệ được gì**.

Giải pháp: mỗi chứng chỉ có một **salt ngẫu nhiên 32 byte** do Issuer Portal sinh ra. Không có salt thì không thể dò ngược hash; salt chỉ nằm trong “gói bí mật” của sinh viên.

### 3.2. Lược đồ

```text
citizenIdHash = keccak256(abi.encodePacked(bytes32 salt, string "CCCD:" + cccd))
gpaHash       = keccak256(abi.encodePacked(bytes32 salt, string "GPA:"  + gpa))
```

Tiền tố `CCCD:` / `GPA:` tách miền giá trị để hai trường không bao giờ trùng hash.

### 3.3. Chuẩn hóa trước khi băm

| Trường | Quy tắc | Ví dụ |
| --- | --- | --- |
| CCCD | Bỏ mọi khoảng trắng; đúng 12 chữ số | `" 079 205 001 234 "` → `079205001234` |
| GPA | 2 chữ số thập phân + `/` + thang điểm | `3.45` thang 4 → `3.45/4`; `8.5` thang 10 → `8.50/10` |

### 3.4. Test vector (salt = `0x1111…11`, 32 byte)

| Đầu vào | Hash |
| --- | --- |
| `CCCD:079205001234` | `0x30c29bcb0d91e2372197bc596ba1cb94df6fca8ff39c173ae78d6ff11ab3c789` |
| `GPA:3.45/4` | `0x0665cc1dad35a95eb18f81e7bff1af02e032e183a95826755fb85fc5de3d42b9` |
| SHA-256 của chuỗi `VeriCred sample diploma` | `0x92d6ad396927fe134d7966dd547271b03a2daaca5c3cfb6415567876e9f66d35` |

```ts
// TypeScript (ethers v6) — frontend/src/lib/crypto.ts
solidityPackedKeccak256(["bytes32", "string"], [salt, `CCCD:${cccd}`]);
```

```python
# Python (Web3.py) — backend/app/services/hashing.py
Web3.solidity_keccak(["bytes32", "string"], [salt, f"CCCD:{cccd}"]).to_0x_hex()
```

Cả hai đã được kiểm chứng cho ra đúng test vector trên (khớp với test `CredentialRegistry.ts`).

## 4. Hash file (tính toàn vẹn)

- `documentHash = SHA-256(nội dung file bằng)`, tính trên trình duyệt bằng `crypto.subtle.digest`.
- Verifier có 2 cách kiểm tra:
  1. **Retrieve:** tải file theo `documentCID` từ IPFS → tính SHA-256 → so với `documentHash` on-chain.
  2. **File ứng viên gửi qua email:** kéo-thả PDF vào Verifier → so SHA-256. Sửa dù chỉ 1 byte là hash khác → phát hiện bằng bị chỉnh sửa.
- CID của IPFS vốn đã là hash nội dung; `documentHash` thêm vào để đối chiếu được cả file **không** đi qua IPFS và đáp ứng yêu cầu “mã Hash của file PDF” của đề bài.

## 5. Mã hóa bảng điểm (AES-GCM-256)

| Thông số | Giá trị |
| --- | --- |
| Thuật toán | AES-GCM, khóa 256 bit (WebCrypto `crypto.subtle`) |
| IV | 12 byte ngẫu nhiên, mỗi file một IV — **công khai**, lưu trong `metadata.credential.transcript.iv` (base64url) |
| Khóa | Sinh ngẫu nhiên, xuất `raw` → base64url — **chỉ** nằm trong gói bí mật |
| Đầu ra | Ciphertext + auth tag 16 byte → upload IPFS dưới dạng `application/octet-stream` |
| Toàn vẹn | GCM tự xác thực: sai khóa hoặc file bị sửa → giải mã thất bại |

Backend **không bao giờ thấy bảng điểm dạng rõ** — trình duyệt mã hóa xong mới gửi đi.

## 6. Gói bí mật & link chia sẻ

Sau khi phát hành, Issuer Portal tạo **gói bí mật** để giao cho sinh viên (QR hoặc file JSON — thực tế gửi qua email/cổng sinh viên):

```json
{ "version": 1, "credentialNo": "UIT-2026-HTTT-000123", "salt": "0x…32 byte…", "transcriptKey": "base64url…" }
```

Sinh viên tạo link cho nhà tuyển dụng:

```text
https://<app>/verify?no=UIT-2026-HTTT-000123&holder=0x90F7…b906#s=<salt>&k=<transcriptKey>
                     └─────────── công khai ──────────────────┘└──────── bí mật ────────┘
```

- Phần sau `#` (fragment) **không được trình duyệt gửi lên server** → salt/khóa chỉ đi từ ứng viên tới nhà tuyển dụng.
- Không kèm fragment → Verifier vẫn xác thực được bằng (trạng thái, đơn vị cấp, file gốc), chỉ không đối chiếu được CCCD/GPA và không mở được bảng điểm. Sinh viên chủ động chọn mức chia sẻ.

## 7. Upload qua backend (Pinata)

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant MM as MetaMask
    participant BE as Backend FastAPI
    participant SC as CredentialRegistry
    participant P as Pinata
    FE->>MM: personal_sign("VeriCred: xác nhận quyền upload…", thời điểm)
    MM-->>FE: chữ ký (dùng lại ~4 phút)
    FE->>BE: POST /api/ipfs/file (multipart) + X-Upload-Address / -Issued-At / -Signature
    BE->>BE: Khôi phục địa chỉ từ chữ ký, kiểm tra còn hạn (5 phút) → sai: 401
    BE->>SC: isTrustedIssuer(địa chỉ) (eth_call)
    SC-->>BE: false → 403 · true → tiếp tục
    BE->>BE: Kiểm tra kích thước, loại file
    BE->>P: POST uploads.pinata.cloud/v3/files (Bearer JWT, network=public, keyvalues.uploader)
    P-->>BE: data.cid
    BE-->>FE: cid, size, sha256, gatewayUrl
```

- **Vì sao không gọi Pinata thẳng từ frontend:** mọi biến `VITE_*` bị nhúng vào bundle JS, ai mở DevTools cũng đọc được → JWT bị lộ, người khác dùng hết quota hoặc upload nội dung xấu bằng tài khoản nhóm. Repo lại public.
- JWT chỉ cấp scope tối thiểu `org:files:write`; lộ JWT → thu hồi ngay trên Pinata.
- Phải gửi `network=public` (mặc định của Pinata là `private`).
- Gateway: dedicated gateway của Pinata (`https://<tên>.mypinata.cloud/ipfs/`) hoặc gateway công cộng (`https://ipfs.io/ipfs/`); cấu hình bằng `VITE_IPFS_GATEWAY` / `PINATA_GATEWAY`.

### 7.1. Kiểm soát truy cập tài nguyên theo vai trò (RBAC)

Vai trò **không lưu ở backend** mà đọc trực tiếp từ smart contract — một nguồn sự thật duy nhất cho cả quyền ghi chứng chỉ (on-chain) lẫn quyền ghi tài nguyên IPFS (off-chain):

| Vai trò | Xác định bằng | Cách chứng minh khi gọi |
| --- | --- | --- |
| Quản trị | `DEFAULT_ADMIN_ROLE` trên `CredentialRegistry` | Ký giao dịch bằng ví admin |
| Đơn vị phát hành | `isTrustedIssuer(ví)` = có `ISSUER_ROLE` **và** hồ sơ đang `active` | On-chain: ký giao dịch · Backend IPFS: chữ ký `personal_sign` còn hạn (`app/services/upload_auth.py`) |
| Người học | `ownerOf(tokenId)` trên `CredentialSBT` = ví mình; giữ gói bí mật | Giữ ví + salt + khóa bảng điểm |
| Nhà tuyển dụng / công khai | Không cần vai trò | — (chỉ đọc) |

**Ma trận quyền** (✅ được phép · ❌ bị chặn · 🔑 chỉ khi có khóa/salt từ người học):

| Tài nguyên · thao tác | Quản trị | Đơn vị phát hành | Người học | Nhà tuyển dụng / công khai | Cơ chế thực thi |
| --- | :---: | :---: | :---: | :---: | --- |
| Định danh / gỡ / kích hoạt lại đơn vị phát hành | ✅ | ❌ | ❌ | ❌ | `onlyRole(DEFAULT_ADMIN_ROLE)` |
| **Upload file bằng, bảng điểm (IPFS)** — `POST /api/ipfs/file` | ❌¹ | ✅ | ❌ | ❌ | Chữ ký ví + `isTrustedIssuer()` → 401 / 403 |
| **Upload metadata (IPFS)** — `POST /api/ipfs/json` | ❌¹ | ✅ | ❌ | ❌ | Như trên + validate JSON Schema (422) |
| Phát hành chứng chỉ + mint SBT | ❌¹ | ✅ (đúng loại được phép) | ❌ | ❌ | `onlyTrustedIssuer`, `_isTypeAllowed` |
| Thu hồi chứng chỉ | ❌ | ✅ chỉ chứng chỉ do mình cấp | ❌ | ❌ | `NotCredentialIssuer` |
| Đọc trạng thái, hash, CID (on-chain) | ✅ | ✅ | ✅ | ✅ | Hàm `view` công khai |
| Tải file bằng gốc, metadata (IPFS) | ✅ | ✅ | ✅ | ✅ | Gateway công khai — nội dung vốn công khai |
| Đọc bảng điểm (IPFS) | ❌ | ❌² | ✅ | 🔑 | Ciphertext AES-GCM-256; khóa chỉ trong gói bí mật / fragment `#k=` |
| Đối chiếu CCCD / GPA | ❌ | ❌² | ✅ | 🔑 | Hash có salt; salt chỉ trong gói bí mật / fragment `#s=` |
| Chuyển nhượng SBT | ❌ | ❌ | ❌ | ❌ | Soulbound (ERC-5192), `SoulboundTransferBlocked` |

¹ Trừ khi ví admin cũng được định danh là đơn vị phát hành. ² Đơn vị phát hành chỉ thấy được lúc tạo (trên trình duyệt của mình); hệ thống không lưu lại khóa/salt.

**Đặc điểm của cơ chế chữ ký:**

- Thông điệp gồm địa chỉ ví, `chainId`, thời điểm ký → chữ ký cho mạng khác hoặc quá 5 phút (`UPLOAD_AUTH_TTL_SECONDS`) bị từ chối; khai địa chỉ người khác thì địa chỉ khôi phục không khớp → 401.
- Không cần tài khoản/mật khẩu hay phiên đăng nhập; gỡ quyền một đơn vị ở trang Quản trị là đơn vị đó **mất quyền upload ngay** (backend hỏi hợp đồng mỗi lần).
- Frontend tái dùng chữ ký ~4 phút → một lần phát hành (bằng + bảng điểm + metadata) chỉ hiện **1** hộp thoại ký, miễn phí (không phải giao dịch).
- Mỗi file trên Pinata được gắn `keyvalues.uploader` = ví đã upload để truy vết.
- Giới hạn: trong 5 phút, chữ ký bị lộ có thể bị dùng lại để upload (không phát hành được chứng chỉ vì việc đó cần ký giao dịch). Triển khai thật có thể thêm nonce dùng một lần.
- Test: `backend/tests/test_upload_auth.py` (đủ ca 200 / 401 / 403 / 503, giả mạo địa chỉ, sai chain, hết hạn) và vector chữ ký dùng chung với `frontend/src/lib/ipfs.test.ts`.

## 8. Ai thấy được gì

| Đối tượng | Thấy được |
| --- | --- |
| Bất kỳ ai | Số hiệu, tên văn bằng, loại, đơn vị cấp, ví người sở hữu, ngày cấp, trạng thái, các hash, file bằng gốc, metadata (gồm tên người học) |
| Nhà tuyển dụng có link đủ fragment | Thêm: đối chiếu được CCCD/GPA ứng viên khai, xem được bảng điểm |
| Sinh viên | Tất cả dữ liệu của mình |
| Backend / Pinata | File bằng, metadata, bảng điểm **đã mã hóa** |

## 9. Hạn chế (đưa vào báo cáo)

- Dữ liệu đã lên IPFS/blockchain gần như không xóa được (unpin chỉ ngừng lưu ở Pinata, node khác có thể còn bản sao) → cân nhắc quyền được lãng quên.
- Link có fragment bị chuyển tiếp thì người nhận cũng đối chiếu được CCCD/GPA → hướng dẫn ứng viên chỉ gửi trực tiếp cho nhà tuyển dụng.
- Tên người học trong metadata là công khai (giống thông tin in trên bằng).
- Mất gói bí mật → sinh viên không mở được bảng điểm (nhưng bằng vẫn xác thực được); trường có thể cấp lại gói nếu còn lưu.

## 10. Checklist rà soát quyền riêng tư (GB-6)

Rà soát ngày 21/11/2026 trên `main` (commit `943948e`) + nhánh `feat/tc3-personal-data-check`; **cập nhật 27/11/2026** các mục 5, 11, 12, 14 sau RBAC upload (PR #15), `lib/share.ts` và User Portfolio (LH-5). ✅ đạt · ⚠️ đạt có điều kiện / cần nhóm lưu ý · ❌ chưa đạt.

| # | Hạng mục | Kết quả | Bằng chứng / ghi chú |
| --- | --- | --- | --- |
| 1 | Metadata công khai không chứa CCCD, GPA, salt, khóa | ✅ | `buildCredentialMetadata` chỉ chép trường có trong lược đồ (whitelist); backend từ chối trường lạ (`additionalProperties: false`). Test: `metadata.test.ts` (“KHÔNG đưa CCCD…”), `issuance.test.ts`, `backend/tests/test_metadata.py` |
| 2 | On-chain chỉ lưu hash có salt, salt ngẫu nhiên 32 byte cho mỗi chứng chỉ | ✅ | `prepareIssuance()` gọi `generateSalt()` (WebCrypto) mỗi lần phát hành |
| 3 | CCCD/GPA không rời trình duyệt ở dạng rõ | ✅ | Băm ở `lib/crypto.ts`; `prepareIssuance()` chỉ gửi lên backend file bằng, bảng điểm đã mã hóa, metadata. Verifier đối chiếu CCCD/GPA hoàn toàn trên trình duyệt (`PersonalDataCheck`), ô nhập tắt `autocomplete`, không lưu lại |
| 4 | Bảng điểm chỉ lên IPFS ở dạng mã hóa AES-GCM-256; backend/Pinata không thấy bản rõ | ✅ | `encryptFile()`; test `issuance.test.ts` kiểm tra byte upload không chứa nội dung gốc |
| 5 | Salt/khóa trong link chia sẻ nằm ở fragment `#`, không gửi lên server | ✅ | `lib/share.ts`: `buildShareLink` chỉ đặt salt/khóa trong fragment; `parseShareLink` chỉ đọc bí mật từ fragment, bỏ qua `?s=`/`?k=` đặt nhầm trong query. Test: `share.test.ts`, `verifier.test.ts` (link thật do Portfolio tạo) |
| 6 | Link ra ngoài không làm lộ URL | ✅ | Mọi `target="_blank"` đều có `rel="noreferrer"`, `window.open` dùng `noopener,noreferrer` (đã sửa trong `TranscriptViewer`); fragment vốn không bao giờ nằm trong header `Referer` |
| 7 | JWT Pinata chỉ ở backend, không nằm trong bundle frontend | ✅ | Frontend upload qua `/api/ipfs/*`; không có biến `VITE_*` chứa bí mật |
| 8 | Không có bí mật trong lịch sử git | ✅ | Quét toàn bộ `git log --all -p`: không có JWT (`eyJhbGci…`), giá trị `PRIVATE_KEY`/`PINATA_JWT`/`ETHERSCAN_API_KEY`, không có file `.env` nào từng được commit |
| 9 | Log backend không ghi JWT, nội dung file, dữ liệu cá nhân | ✅ | `pinata.py` chỉ log tên file, kích thước, mã HTTP, loại exception; `chain.py` chỉ log loại exception. Backend không bao giờ nhận CCCD/GPA |
| 10 | Frontend không `console.log` dữ liệu nhạy cảm | ✅ | Không có `console.*` trong `frontend/src` (trừ test) |
| 11 | `localStorage` không chứa dữ liệu nhạy cảm | ✅ / ⚠️ | Ngoài giao diện sáng/tối và cờ “Ngắt ví”, Portfolio lưu gói bí mật (salt + khóa bảng điểm) vào `vericred-secrets-<chainId>` **chỉ khi người học bấm “Lưu gói bí mật”**; mỗi chứng chỉ có nút “Xóa khỏi trình duyệt này”, giao diện nhắc xóa khi dùng máy chung và chỉ hiện salt rút gọn. ⚠️ localStorage không mã hóa: ai dùng chung hồ sơ trình duyệt vẫn đọc được |
| 12 | Backend chống lạm dụng upload | ✅ / ⚠️ | Từ PR #15: chỉ ví đơn vị phát hành (chữ ký EIP-191 còn hạn 5 phút + `isTrustedIssuer()` on-chain) mới upload được (401/403); thêm giới hạn kích thước (413), loại file (415, kiểm tra magic bytes), CORS chỉ cho origin frontend. ⚠️ Chưa giới hạn tần suất theo ví |
| 13 | Dữ liệu seed là dữ liệu giả | ✅ / ⚠️ | CCCD `079205001234`, GPA `3.45/4`, tên “(Demo)”. Seed dùng **salt cố định công khai** `0x11…11` để dễ demo → không được dùng cách này cho dữ liệu thật |
| 14 | Lịch sử trình duyệt của nhà tuyển dụng | ✅ / ⚠️ | Verifier đọc `#s`/`#k` vào state rồi thay URL bằng bản không có fragment (`navigate(..., { replace: true })`, giữ `?no=&holder=`) → salt/khóa không nằm lại trên thanh địa chỉ, dấu trang. ⚠️ Mục lịch sử ghi lúc mở link vẫn có thể còn URL gốc; tải lại trang thì phải mở lại link để có salt/khóa |
| 15 | Gateway IPFS thấy ai tải CID nào | ⚠️ | Pinata/gateway công cộng biết IP người xem file bằng/metadata (vốn công khai). Bảng điểm tải về vẫn là ciphertext |

**Kết luận:** các yêu cầu cốt lõi (không lộ CCCD/GPA/bảng điểm, không lộ JWT) đều đạt. Ba việc đề xuất làm trước khi demo đã xong ngày 27/11/2026: (1) `lib/share.ts` đưa salt/khóa qua fragment; (2) Verifier xóa fragment khỏi thanh địa chỉ sau khi đọc; (3) Portfolio có nút xóa gói bí mật khỏi `localStorage`. Các mục ⚠️ còn lại đưa vào phần hạn chế của báo cáo (mục 5.4).
