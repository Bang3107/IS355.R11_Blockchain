"""Upload lên IPFS qua Pinata — Tiêu chí 3 · Phụ trách: Bảo.

Backend giữ PINATA_JWT (repo public → tuyệt đối không đưa JWT vào frontend).
Tài liệu: https://docs.pinata.cloud/api-reference/endpoint/upload-a-file
  POST https://uploads.pinata.cloud/v3/files
  Header : Authorization: Bearer <PINATA_JWT>   (JWT chỉ cần scope org:files:write)
  Form   : file, network="public" (mặc định là private → gateway công khai không tải được!), name, keyvalues
  Kết quả: {"data": {"id", "cid", "size", "mime_type", ...}} → CID nằm ở data.cid
"""

from typing import Any

from fastapi import HTTPException

from app.config import get_settings
from app.schemas import UploadResponse

PINATA_UPLOAD_URL = "https://uploads.pinata.cloud/v3/files"


class PinataClient:
    def __init__(self, jwt: str, gateway: str):
        self._jwt = jwt
        self._gateway = gateway.rstrip("/") + "/"

    def gateway_url(self, cid: str) -> str:
        return f"{self._gateway}{cid}"

    async def upload_file(self, data: bytes, filename: str, content_type: str) -> UploadResponse:
        """TODO(bao): Upload `data` lên Pinata (network=public) bằng httpx.AsyncClient.

        - Tính sha256 trên đúng `data` (hashlib) → "0x" + hexdigest.
        - Lỗi mạng/HTTP từ Pinata → HTTPException(502, detail rõ ràng); không log JWT.
        """
        raise NotImplementedError("TODO(bao): PinataClient.upload_file()")

    async def upload_json(self, content: dict[str, Any], name: str) -> UploadResponse:
        """TODO(bao): Serialize JSON (UTF-8, ensure_ascii=False) rồi upload như 1 file application/json."""
        raise NotImplementedError("TODO(bao): PinataClient.upload_json()")


def get_pinata() -> PinataClient:
    """FastAPI dependency — 503 nếu chưa cấu hình PINATA_JWT."""
    settings = get_settings()
    if settings.pinata_jwt is None or not settings.pinata_jwt.get_secret_value():
        raise HTTPException(status_code=503, detail="Chưa cấu hình PINATA_JWT trong backend/.env")
    return PinataClient(settings.pinata_jwt.get_secret_value(), settings.pinata_gateway)
