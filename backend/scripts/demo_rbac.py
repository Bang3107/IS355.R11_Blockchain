"""Minh họa RBAC cho tài nguyên IPFS (Tiêu chí 3) — Phụ trách: Bảo.

Gọi API upload của backend theo 2 cách bị từ chối, để quay video / chụp ảnh minh chứng:
    1. Không có chữ ký ví                       → 401 Unauthorized
    2. Có chữ ký hợp lệ nhưng ví KHÔNG phải đơn vị phát hành → 403 Forbidden
(Trường hợp được phép — ví đơn vị phát hành — demo trên Issuer Portal bằng MetaMask.)

Ví ở bước 2 là ví ngẫu nhiên tạo mới mỗi lần chạy, không có tài sản; private key không được in ra.

Chạy trong thư mục backend/ (đã kích hoạt .venv):
    python -m scripts.demo_rbac                                   # backend local
    python -m scripts.demo_rbac --backend https://vericred-api.onrender.com
"""

import argparse
import sys
import time

import httpx
from eth_account import Account
from eth_account.messages import encode_defunct

from app.services.upload_auth import build_upload_message

SAMPLE_PDF = b"%PDF-1.4\n% VeriCred demo RBAC - file nay se khong duoc upload\n%%EOF\n"


def show(step: str, res: httpx.Response, expected: int) -> bool:
    ok = res.status_code == expected
    try:
        detail = res.json().get("detail", res.text)
    except ValueError:
        detail = res.text
    mark = "✓" if ok else "✗"
    print(f"{mark} {step}\n    → HTTP {res.status_code} (mong đợi {expected}): {detail}\n")
    return ok


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Minh họa kiểm soát truy cập upload IPFS theo vai trò")
    parser.add_argument("--backend", default="http://localhost:8000", help="Địa chỉ backend (mặc định: local)")
    args = parser.parse_args(argv)
    base = args.backend.rstrip("/")

    with httpx.Client(timeout=90) as client:  # Render free có thể mất ~60 giây để “thức dậy”
        health = client.get(f"{base}/api/health").json()
        chain_id = int(health["chainId"])
        print(f"Backend: {base} · chainId {chain_id}\n")

        files = {"file": ("demo-rbac.pdf", SAMPLE_PDF, "application/pdf")}
        ok1 = show(
            "[1] Upload KHÔNG kèm chữ ký ví",
            client.post(f"{base}/api/ipfs/file", files=files),
            401,
        )

        stranger = Account.create()  # ví ngẫu nhiên, chưa từng được định danh
        issued_at = int(time.time())
        message = build_upload_message(stranger.address, chain_id, issued_at)
        signature = stranger.sign_message(encode_defunct(text=message)).signature.to_0x_hex()
        headers = {
            "X-Upload-Address": stranger.address,
            "X-Upload-Issued-At": str(issued_at),
            "X-Upload-Signature": signature,
        }
        ok2 = show(
            f"[2] Upload có chữ ký hợp lệ của ví thường {stranger.address}",
            client.post(f"{base}/api/ipfs/file", files=files, headers=headers),
            403,
        )

    print("Kết luận:", "RBAC hoạt động đúng." if ok1 and ok2 else "CÓ BƯỚC KHÔNG ĐÚNG KỲ VỌNG — kiểm tra backend.")
    return 0 if ok1 and ok2 else 1


if __name__ == "__main__":
    sys.exit(main())
