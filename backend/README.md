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
| POST | `/api/ipfs/file` | Upload file bằng / bảng điểm đã mã hóa (multipart `file`, `name`) — tối đa `MAX_UPLOAD_MB` (413), chỉ PDF/PNG/JPG/octet-stream (415) | ✅ |
| POST | `/api/ipfs/json` | Upload metadata JSON — **đã validate** theo [lược đồ chung](../shared/schemas/credential-metadata.schema.json) | ✅ |
| GET | `/api/credentials/{credentialNo}/verify` | `verifyCredential()` + thông tin issuer | ⏳ TODO(vu) |
| GET | `/api/holders/{address}/credentials` | Danh sách chứng chỉ của ví | ⏳ TODO(vu) |
| GET | `/api/ownership?holder=0x…&tokenId=1` | `checkOwnership()` trên SBT | ⏳ TODO(vu) |

JSON trả về dùng **camelCase** (khớp TypeScript), định nghĩa ở [`app/schemas.py`](app/schemas.py).

## Kiểm thử

```bash
pytest          # 9 passed, 3 skipped (đặc tả TODO trong tests/test_todo_specs.py)
```

Hiện thực xong phần của mình → xóa `@pytest.mark.skip` tương ứng và chạy lại tới khi xanh.

## CLI (Web3.py)

```bash
python -m scripts.verify_cli UIT-2026-HTTT-000001 --holder 0x90F7... --cccd 079205001234 --salt 0x1111...
```

⏳ TODO(vu) — minh họa nhà tuyển dụng kiểm tra tự động hàng loạt (exit code 0 = hợp lệ).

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
    ├── chain.py            # ✅ get_web3/get_registry/get_sbt · ⏳ TODO(vu) nghiệp vụ
    ├── hashing.py          # ⏳ TODO(vu) lược đồ băm CCCD/GPA bằng Python
    ├── metadata.py         # ✅ validate metadata theo JSON Schema
    └── pinata.py           # ✅ upload Pinata (network=public), lỗi Pinata → 502/504
scripts/verify_cli.py       # ⏳ TODO(vu)
tests/                      # pytest
```

## Ghi chú Pinata

- Endpoint: `POST https://uploads.pinata.cloud/v3/files`, header `Authorization: Bearer <JWT>`; JWT chỉ cần scope `org:files:write`.
- **Bắt buộc gửi `network=public`** — mặc định Pinata để `private`, gateway công khai sẽ không tải được.
- CID nằm ở `data.cid` trong response.
- Lộ JWT (lỡ commit, gửi nhầm) → **thu hồi key ngay** trên Pinata rồi tạo key mới.
