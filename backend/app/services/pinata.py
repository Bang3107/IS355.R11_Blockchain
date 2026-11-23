"""Upload lên IPFS qua Pinata — Tiêu chí 3 · Phụ trách: Bảo.

Backend giữ PINATA_JWT (repo public → tuyệt đối không đưa JWT vào frontend).
Tài liệu: https://docs.pinata.cloud/api-reference/endpoint/upload-a-file
  POST https://uploads.pinata.cloud/v3/files
  Header : Authorization: Bearer <PINATA_JWT>   (JWT chỉ cần scope org:files:write)
  Form   : file, network="public" (mặc định là private → gateway công khai không tải được!), name, keyvalues
  Kết quả: {"data": {"id", "cid", "size", "mime_type", ...}} → CID nằm ở data.cid
"""

import hashlib
import json
import logging
from typing import Any

import httpx
from fastapi import HTTPException

from app.config import get_settings
from app.schemas import UploadResponse

PINATA_UPLOAD_URL = "https://uploads.pinata.cloud/v3/files"
PINATA_TIMEOUT = httpx.Timeout(60.0, connect=10.0)

logger = logging.getLogger(__name__)


def sha256_hex(data: bytes) -> str:
    """SHA-256 dạng hex 0x… (64 ký tự thường) — cùng định dạng với documentHash on-chain."""
    return "0x" + hashlib.sha256(data).hexdigest()


class PinataClient:
    def __init__(self, jwt: str, gateway: str, transport: httpx.AsyncBaseTransport | None = None):
        self._jwt = jwt
        self._gateway = gateway.rstrip("/") + "/"
        # `transport` chỉ dùng trong test (httpx.MockTransport) để không gọi mạng thật.
        self._transport = transport

    def gateway_url(self, cid: str) -> str:
        return f"{self._gateway}{cid}"

    async def upload_file(
        self, data: bytes, filename: str, content_type: str, uploader: str | None = None
    ) -> UploadResponse:
        """Upload `data` lên Pinata (network=public) và trả về CID + SHA-256 của đúng byte đã gửi."""
        digest = sha256_hex(data)
        form = {
            "network": "public",
            "name": filename,
            # keyvalues giúp tìm file trên dashboard Pinata (kèm ví đã upload để truy vết); không chứa dữ liệu nhạy cảm.
            "keyvalues": json.dumps({"app": "vericred", "sha256": digest, **({"uploader": uploader} if uploader else {})}),
        }
        files = {"file": (filename, data, content_type)}
        headers = {"Authorization": f"Bearer {self._jwt}"}

        try:
            async with httpx.AsyncClient(timeout=PINATA_TIMEOUT, transport=self._transport) as client:
                res = await client.post(PINATA_UPLOAD_URL, headers=headers, data=form, files=files)
        except httpx.TimeoutException as exc:
            logger.warning("Pinata timeout khi upload %s (%d byte)", filename, len(data))
            raise HTTPException(status_code=504, detail="Pinata phản hồi quá lâu, vui lòng thử lại") from exc
        except httpx.HTTPError as exc:
            # Không log request/headers → không lộ JWT.
            logger.warning("Lỗi mạng khi gọi Pinata: %s", type(exc).__name__)
            raise HTTPException(status_code=502, detail="Không kết nối được tới Pinata") from exc

        if res.status_code in (401, 403):
            raise HTTPException(status_code=502, detail="Pinata từ chối JWT (sai, hết hạn hoặc thiếu quyền org:files:write)")
        if res.status_code == 429:
            raise HTTPException(status_code=502, detail="Pinata giới hạn tần suất (429), thử lại sau ít phút")
        if res.is_error:
            logger.warning("Pinata trả HTTP %d: %s", res.status_code, res.text[:300])
            raise HTTPException(status_code=502, detail=f"Pinata trả lỗi HTTP {res.status_code}")

        try:
            payload = res.json()["data"]
            cid = str(payload["cid"])
        except (ValueError, KeyError, TypeError) as exc:
            raise HTTPException(status_code=502, detail="Phản hồi của Pinata không có CID") from exc

        return UploadResponse(
            cid=cid,
            size=int(payload.get("size") or len(data)),
            sha256=digest,
            gateway_url=self.gateway_url(cid),
        )

    async def upload_json(self, content: dict[str, Any], name: str, uploader: str | None = None) -> UploadResponse:
        """Serialize JSON (UTF-8, giữ nguyên tiếng Việt) rồi upload như 1 file application/json."""
        data = json.dumps(content, ensure_ascii=False, indent=2).encode("utf-8")
        filename = name if name.lower().endswith(".json") else f"{name}.json"
        return await self.upload_file(data, filename, "application/json", uploader=uploader)


def get_pinata() -> PinataClient:
    """FastAPI dependency — 503 nếu chưa cấu hình PINATA_JWT."""
    settings = get_settings()
    if settings.pinata_jwt is None or not settings.pinata_jwt.get_secret_value():
        raise HTTPException(status_code=503, detail="Chưa cấu hình PINATA_JWT trong backend/.env")
    return PinataClient(settings.pinata_jwt.get_secret_value(), settings.pinata_gateway)
