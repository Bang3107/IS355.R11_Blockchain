# Minh chứng Soulbound Token (TC4) & Web3.py trên Ethereum Sepolia

> Tài liệu ghi nhận kết quả kiểm chứng thực tế trên mạng **Ethereum Sepolia (`chainId 11155111`)** vào ngày **22/11/2026** (trước khi chuyển đổi vai ví seed sang Công ty ABC nếu dùng chung 1 ví). Phụ trách: **Thái Văn Vũ**.

---

## 1. Địa chỉ hợp đồng & Chứng chỉ đang lưu trên Sepolia

| Đối tượng | Địa chỉ / Mã định danh | Liên kết Etherscan |
| --- | --- | --- |
| `CredentialSBT` (ERC-721 + ERC-5192) | `0x569A64b4C0dbCab8BC229eF25BCfeF869Ea40B11` | [Xem hợp đồng (Verified)](https://sepolia.etherscan.io/address/0x569A64b4C0dbCab8BC229eF25BCfeF869Ea40B11#code) |
| `CredentialRegistry` | `0xc71Dc18Ee6c77384cBbfd7Cf77A8554803FAeA72` | [Xem hợp đồng (Verified)](https://sepolia.etherscan.io/address/0xc71Dc18Ee6c77384cBbfd7Cf77A8554803FAeA72#code) |
| Token `#1` (`UIT-2026-HTTT-SEED01`) | Trạng thái `Valid` · chủ sở hữu `0x6b00...fCa08` | [Trang NFT `#1`](https://sepolia.etherscan.io/nft/0x569A64b4C0dbCab8BC229eF25BCfeF869Ea40B11/1) · [Tx phát hành](https://sepolia.etherscan.io/tx/0xe56b5c6973cfd21717268d90e9a85ef63382d1f0c0a8992abe03cdf77e98cd62) |
| Token `#2` (`UIT-2026-CC-SEED02`) | Trạng thái `Revoked` · vẫn giữ SBT làm lịch sử | [Trang NFT `#2`](https://sepolia.etherscan.io/nft/0x569A64b4C0dbCab8BC229eF25BCfeF869Ea40B11/2) · [Tx thu hồi](https://sepolia.etherscan.io/tx/0xcf30af932565d4353e7ab357e460aed965a2b0a458cdf4b23b320059e4d0663b) |

---

## 2. Trạng thái số dư Sepolia ETH & phân quyền ví demo (kiểm tra lúc 20:20 ngày 22/11/2026)

| Thành viên / Vai | Địa chỉ ví | Quyền on-chain hiện tại | Số dư Sepolia ETH | Trạng thái chuẩn bị |
| --- | --- | --- | ---: | --- |
| **Vũ** (Deployer / Issuer mẫu) | `0x6b00fA37a9cAFaEdebE082b2Fb180D89581fCa08` | `DEFAULT_ADMIN_ROLE = true` · `IssuerType.Education` (Seed) | `0,017947 ETH` | Cần nhận thêm 0,05 ETH từ Faucet để đạt `≥ 0,05 ETH` theo `docs/09` |
| **Bằng** (Quản trị hệ thống) | `0xe1fC1b16ffdEbf7854dCd1d87167B33dDD58deFB` | `DEFAULT_ADMIN_ROLE = true` ([tx `0x5d02…62cb`](https://sepolia.etherscan.io/tx/0x5d02088e8a798c0cbfc387b0ca318a8cad8c0ea4a1da685f94197e83092962cb)) | `0,000000 ETH` | Cần Bằng xin `0,05 ETH` để ký `addIssuer` / `e2e:sepolia` |
| **Hương** (Trường ĐH CNTT — UIT) | *(Chờ gửi địa chỉ ví)* | Chưa định danh | — | Tự xin `0,05 ETH` & gửi địa chỉ cho Bằng `addIssuer` |
| **Bảo** (Trường 2 RBAC + Sinh viên) | *(Chờ gửi địa chỉ ví)* | Chưa định danh | — | Tự xin `0,05 ETH` & gửi địa chỉ cho Bằng `addIssuer` |

---

## 3. Minh chứng chuẩn ERC-721, ERC-5192 & chặn chuyển nhượng trực tiếp trên Sepolia

Truy vấn trực tiếp hợp đồng `CredentialSBT` (`0x569A64b4C0dbCab8BC229eF25BCfeF869Ea40B11`) trên mạng Sepolia tại block `#12189108`:

```text
supportsInterface ERC-721  (0x80ac58cd) : True
supportsInterface ERC-5192 (0xb45a3c0e) : True
ownerOf(1)                              : 0x6b00fA37a9cAFaEdebE082b2Fb180D89581fCa08
locked(1)                               : True
checkOwnership(0x6b00...fCa08, 1)       : True
checkOwnership(0xe1fC...deFB,  1)       : False
```

Kiểm chứng cơ chế **Soulbound (không thể chuyển nhượng & không thể ủy quyền)** qua `eth_call` từ chính ví chủ sở hữu `0x6b00...fCa08`:

```text
transferFrom(0x6b00..., 0xe1fC..., 1)
  -> REVERTED ContractCustomError: 0xef4423d90000000000000000000000000000000000000000000000000000000000000001
     (Giải mã ABI: SoulboundTransferBlocked(uint256 tokenId = 1))

safeTransferFrom(0x6b00..., 0xe1fC..., 1)
  -> REVERTED ContractCustomError: 0xef4423d90000000000000000000000000000000000000000000000000000000000000001
     (Giải mã ABI: SoulboundTransferBlocked(uint256 tokenId = 1))

approve(0xe1fC..., 1)
  -> REVERTED ContractCustomError: 0x8a36cc86
     (Giải mã ABI: SoulboundApprovalBlocked())

setApprovalForAll(0xe1fC..., True)
  -> REVERTED ContractCustomError: 0x8a36cc86
     (Giải mã ABI: SoulboundApprovalBlocked())
```

Kiểm tra tài nguyên IPFS gắn với `tokenURI(1)` (`ipfs://bafkreig4rju72m74wnljqjoqsbvhli3kf2dcjj27dfgsmfub3p67mnsq4a`) qua Dedicated Gateway của Pinata:

```text
metadata #1    : HTTP 200 | application/json | 2094 bytes
                 name="Bằng Kỹ sư Hệ thống thông tin — UIT-2026-HTTT-SEED01" | 5 attributes
image (PNG)    : HTTP 200 | image/png        | 2049 bytes (CID: bafkreihxmbwmlgwubx7nr7bojxwiglgiozrmn3x3atewe6bvuu4m7fgsr4)
document (PDF) : HTTP 200 | application/pdf  |  833 bytes (CID: bafkreidxxnusgwqt4jldqqrnehcfawj5xckftr43xygm7jkksnmekyd7pa)
```

---

## 4. Minh chứng `checkOwnership` & Xác thực qua Web3.py CLI + FastAPI REST API

### 4.1. CLI Web3.py (`backend/scripts/verify_cli.py`) trỏ Sepolia

```text
$ python -m scripts.verify_cli UIT-2026-HTTT-SEED01 --holder 0x6b00fA37a9cAFaEdebE082b2Fb180D89581fCa08 --cccd 079205001234 --gpa 3.45/4 --salt 0x1111111111111111111111111111111111111111111111111111111111111111
Số hiệu    : UIT-2026-HTTT-SEED01
Trạng thái : HỢP LỆ (Valid)
Chain ID   : 11155111 (block #12189108)
Văn bằng   : Bằng Kỹ sư Hệ thống thông tin [Degree] (tokenId #1)
Ngày cấp   : 2026-11-18T03:22:48+00:00
Đơn vị cấp : Trường ĐH Công nghệ Thông tin - ĐHQG-HCM (Seed) (Education) [Tin cậy]
Ví issuer  : 0x6b00fA37a9cAFaEdebE082b2Fb180D89581fCa08
SBT Owner  : 0x6b00fA37a9cAFaEdebE082b2Fb180D89581fCa08 → KHỚP (đang nắm giữ SBT)
CCCD       : KHỚP
GPA        : KHỚP
EXIT:0
```

Kiểm tra 2 kịch bản âm tính (chứng chỉ đã thu hồi và sai chủ sở hữu SBT):

```text
$ python -m scripts.verify_cli UIT-2026-CC-SEED02 --holder 0x6b00fA37a9cAFaEdebE082b2Fb180D89581fCa08
Trạng thái : ĐÃ THU HỒI (Revoked)
Thu hồi lúc: 2026-11-18T03:23:12+00:00 — Lý do: Thu hồi mẫu để kiểm thử trạng thái Revoked và đo gas Sepolia
SBT Owner  : 0x6b00fA37a9cAFaEdebE082b2Fb180D89581fCa08 → KHỚP (đang nắm giữ SBT)
EXIT:1

$ python -m scripts.verify_cli UIT-2026-HTTT-SEED01 --holder 0xe1fC1b16ffdEbf7854dCd1d87167B33dDD58deFB
Trạng thái : HỢP LỆ (Valid)
SBT Owner  : 0xe1fC1b16ffdEbf7854dCd1d87167B33dDD58deFB → KHÔNG KHỚP (chủ thực tế: 0x6b00fA37a9cAFaEdebE082b2Fb180D89581fCa08)
EXIT:1
```

### 4.2. REST API FastAPI (`Web3.py`) trỏ Sepolia (block `#12189125`)

- `GET /api/health` → HTTP `200`:
  `{"status":"ok","chainId":11155111,"rpcConnected":true,"contracts":{"network":"sepolia","startBlock":12148221,"CredentialRegistry":"0xc71Dc18Ee6c77384cBbfd7Cf77A8554803FAeA72","CredentialSBT":"0x569A64b4C0dbCab8BC229eF25BCfeF869Ea40B11"}}`
- `GET /api/ownership?holder=0x6b00fA37a9cAFaEdebE082b2Fb180D89581fCa08&tokenId=1` → HTTP `200`:
  `{"holder":"0x6b00fA37a9cAFaEdebE082b2Fb180D89581fCa08","tokenId":1,"owns":true}`
- `GET /api/ownership?holder=0xe1fC1b16ffdEbf7854dCd1d87167B33dDD58deFB&tokenId=1` → HTTP `200`:
  `{"holder":"0xe1fC1b16ffdEbf7854dCd1d87167B33dDD58deFB","tokenId":1,"owns":false}`
- `GET /api/credentials/UIT-2026-HTTT-SEED01/verify` → HTTP `200` (trả đầy đủ thông tin chứng chỉ, issuer, `issuerTrusted: true`, `chainId: 11155111`, `blockNumber: 12189125`).
