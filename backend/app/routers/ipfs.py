"""Proxy upload IPFS — Tiêu chí 3 · Phụ trách: Bảo.

Cả hai endpoint upload chỉ nhận ví đơn vị phát hành (RBAC — app/services/upload_auth.py).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Form, HTTPException, UploadFile

from app.config import get_settings
from app.schemas import JsonUploadRequest, UploadResponse
from app.services.metadata import metadata_errors
from app.services.pinata import PinataClient, get_pinata
from app.services.upload_auth import require_issuer

router = APIRouter()

# Loại file được phép → chữ ký đầu file (magic bytes) để không tin hoàn toàn vào Content-Type client gửi.
# application/octet-stream: bảng điểm ĐÃ mã hóa AES-GCM (ciphertext ngẫu nhiên, không có chữ ký).
ALLOWED_TYPES: dict[str, tuple[bytes, ...]] = {
    "application/pdf": (b"%PDF-",),
    "image/png": (b"\x89PNG\r\n\x1a\n",),
    "image/jpeg": (b"\xff\xd8\xff",),
    "application/octet-stream": (),
}
MAX_NAME_LENGTH = 120
READ_CHUNK = 1024 * 1024


async def _read_limited(file: UploadFile, max_bytes: int) -> bytes:
    """Đọc từng khối, dừng ngay khi vượt giới hạn (không nạp cả file lớn vào RAM)."""
    if file.size is not None and file.size > max_bytes:
        raise _too_large(max_bytes)
    chunks: list[bytes] = []
    total = 0
    while chunk := await file.read(READ_CHUNK):
        total += len(chunk)
        if total > max_bytes:
            raise _too_large(max_bytes)
        chunks.append(chunk)
    return b"".join(chunks)


def _too_large(max_bytes: int) -> HTTPException:
    return HTTPException(status_code=413, detail=f"File vượt quá giới hạn {max_bytes // (1024 * 1024)} MB")


def _check_type(content_type: str, data: bytes) -> None:
    if content_type not in ALLOWED_TYPES:
        allowed = ", ".join(ALLOWED_TYPES)
        raise HTTPException(status_code=415, detail=f"Loại file không được hỗ trợ: {content_type}. Chỉ nhận: {allowed}")
    signatures = ALLOWED_TYPES[content_type]
    if signatures and not data.startswith(signatures):
        raise HTTPException(status_code=415, detail=f"Nội dung file không đúng định dạng {content_type}")


@router.post("/file", response_model=UploadResponse, summary="Upload file bằng / bảng điểm (đã mã hóa)")
async def upload_file(
    file: UploadFile,
    issuer: Annotated[str, Depends(require_issuer)],
    pinata: Annotated[PinataClient, Depends(get_pinata)],
    name: Annotated[str | None, Form(max_length=MAX_NAME_LENGTH)] = None,
) -> UploadResponse:
    content_type = (file.content_type or "application/octet-stream").split(";")[0].strip().lower()
    if content_type not in ALLOWED_TYPES:
        _check_type(content_type, b"")  # báo 415 trước khi đọc file

    data = await _read_limited(file, get_settings().max_upload_mb * 1024 * 1024)
    if not data:
        raise HTTPException(status_code=400, detail="File rỗng")
    _check_type(content_type, data)

    filename = (name or file.filename or "file").strip()[:MAX_NAME_LENGTH] or "file"
    return await pinata.upload_file(data, filename, content_type, uploader=issuer)


@router.post("/json", response_model=UploadResponse, summary="Upload metadata JSON (validate theo lược đồ chung)")
async def upload_json(
    body: JsonUploadRequest,
    issuer: Annotated[str, Depends(require_issuer)],
    pinata: Annotated[PinataClient, Depends(get_pinata)],
) -> UploadResponse:
    errors = metadata_errors(body.content)
    if errors:
        raise HTTPException(status_code=422, detail={"message": "Metadata không đúng lược đồ", "errors": errors})
    return await pinata.upload_json(body.content, body.name, uploader=issuer)
