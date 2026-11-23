# backend/ — VeriCred API (FastAPI + Web3.py)

Hai nhiệm vụ:

1. **Proxy upload IPFS (Pinata)** — giữ `PINATA_JWT` ở server vì repo public; frontend không bao giờ thấy JWT.
2. **API xác thực bằng Web3.py** — đọc trực tiếp smart contract, cho phép hệ thống HR / script tự động kiểm tra chứng chỉ không cần giao diện web.

Đây là **khung**: app, cấu hình, kết nối hợp đồng, validate metadata đã chạy; phần nghiệp vụ còn `TODO(<tên>)` (trả về HTTP 501).

## Cài đặt

Yêu cầu Python ≥ 3.11 (nhóm dùng 3.12).

```bash
cd backend
python -m venv .venv
# Windows (PowerShell):   .venv\Scripts\Activate.ps1
# Windows (Git Bash):     source .venv/Scripts/activate
# macOS / Linux:          source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env        # điền PINATA_JWT, RPC_URL, CHAIN_ID
uvicorn app.main:app --reload
```

- Swagger UI: http://localhost:8000/docs
- Kiểm tra nhanh: http://localhost:8000/api/health → `rpcConnected: true` khi node/RPC chạy được.

## Endpoint

| Method | Path | Mô tả | Trạng thái |
| --- | --- | --- | --- |
| GET | `/api/health` | Cấu hình, chainId, địa chỉ hợp đồng, kết nối RPC | ✅ |
| POST | `/api/ipfs/file` | Upload file bằng / bảng điểm đã mã hóa (multipart `file`, `name`) — tối đa `MAX_UPLOAD_MB` (413), chỉ PDF/PNG/JPG/octet-stream (415). **Chỉ ví đơn vị phát hành** (401/403, xem dưới) | ✅ |
| POST | `/api/ipfs/json` | Upload metadata JSON — **đã validate** theo [lược đồ chung](../shared/schemas/credential-metadata.schema.json). **Chỉ ví đơn vị phát hành** | ✅ |
| GET | `/api/credentials/{credentialNo}/verify` | `verifyCredential()` + thông tin issuer | ✅ |
| GET | `/api/holders/{address}/credentials` | Danh sách chứng chỉ của ví | ✅ |
| GET | `/api/ownership?holder=0x…&tokenId=1` | `checkOwnership()` trên SBT | ✅ |

**Quyền upload IPFS (RBAC).** Hai endpoint `/api/ipfs/*` cần 3 header do ví đơn vị phát hành ký (`personal_sign`), frontend tự gửi qua `lib/ipfs.ts`:

| Header | Giá trị |
| --- | --- |
| `X-Upload-Address` | Địa chỉ ví |
| `X-Upload-Issued-At` | Thời điểm ký (Unix giây), hạn `UPLOAD_AUTH_TTL_SECONDS` (mặc định 300) |
| `X-Upload-Signature` | Chữ ký của thông điệp `build_upload_message()` trong [`app/services/upload_auth.py`](app/services/upload_auth.py) |

Thiếu/sai/hết hạn → **401** · ví không phải `isTrustedIssuer()` → **403** · không hỏi được blockchain → **503**. Ma trận quyền: [docs/04 §7.1](../docs/04-ipfs-va-bao-mat-du-lieu.md). Thử trên Swagger thì dùng frontend để lấy chữ ký (DevTools → Network → copy 3 header).

JSON trả về dùng **camelCase** (khớp TypeScript), định nghĩa ở [`app/schemas.py`](app/schemas.py).

## Kiểm thử

```bash
pytest          # unit test offline luôn chạy; test tích hợp thật (Pinata / node local) tự chạy khi đủ cấu hình
```

## CLI (Web3.py)

```bash
python -m scripts.verify_cli UIT-2026-HTTT-000001 --holder 0x90F7... --cccd 079205001234 --salt 0x1111...
```

✅ Xác thực trực tiếp trên blockchain qua Web3.py (kiểm tra trạng thái, `checkOwnership`, đối chiếu hash CCCD/GPA; exit code `0` nếu hợp lệ, `1` nếu không).

## Cấu trúc

```text
app/
├── main.py                 # FastAPI app, CORS, router, /api/health, NotImplementedError → 501
├── config.py               # Settings từ .env
├── schemas.py              # Hợp đồng API (Pydantic)
├── contracts/              # ABI + deployments.json — SINH TỰ ĐỘNG bởi blockchain/scripts
├── routers/
│   ├── ipfs.py             # /api/ipfs/*
│   └── credentials.py      # /api/credentials, /api/holders, /api/ownership
└── services/
    ├── chain.py            # ✅ verify_credential, list_holder_credentials, check_ownership (Web3.py)
    ├── hashing.py          # ✅ lược đồ băm CCCD/GPA bằng Python (solidity_keccak)
    ├── metadata.py         # ✅ validate metadata theo JSON Schema
    ├── pinata.py           # ✅ upload Pinata (network=public), lỗi Pinata → 502/504
    └── upload_auth.py      # ✅ RBAC upload: chữ ký ví + isTrustedIssuer() → 401/403
scripts/verify_cli.py       # ✅ CLI xác thực bằng Web3.py
tests/                      # pytest
```

## Ghi chú Pinata

- Endpoint: `POST https://uploads.pinata.cloud/v3/files`, header `Authorization: Bearer <JWT>`; JWT chỉ cần scope `org:files:write`.
- **Bắt buộc gửi `network=public`** — mặc định Pinata để `private`, gateway công khai sẽ không tải được.
- CID nằm ở `data.cid` trong response.
- Lộ JWT (lỡ commit, gửi nhầm) → **thu hồi key ngay** trên Pinata rồi tạo key mới.
