"""Proxy upload IPFS — Tiêu chí 3 · Phụ trách: Bảo."""

from typing import Annotated

from fastapi import APIRouter, Depends, Form, HTTPException, UploadFile

from app.schemas import JsonUploadRequest, UploadResponse
from app.services.metadata import metadata_errors
from app.services.pinata import PinataClient, get_pinata

router = APIRouter()


@router.post("/file", response_model=UploadResponse, summary="Upload file bằng / bảng điểm (đã mã hóa)")
async def upload_file(
    file: UploadFile,
    pinata: Annotated[PinataClient, Depends(get_pinata)],
    name: Annotated[str | None, Form()] = None,
) -> UploadResponse:
    # TODO(bao): giới hạn kích thước (settings.max_upload_mb → 413) và loại file
    #            (application/pdf, image/png, image/jpeg; application/octet-stream cho bảng điểm đã mã hóa → 415)
    data = await file.read()
    return await pinata.upload_file(data, name or file.filename or "file", file.content_type or "application/octet-stream")


@router.post("/json", response_model=UploadResponse, summary="Upload metadata JSON (validate theo lược đồ chung)")
async def upload_json(body: JsonUploadRequest, pinata: Annotated[PinataClient, Depends(get_pinata)]) -> UploadResponse:
    errors = metadata_errors(body.content)
    if errors:
        raise HTTPException(status_code=422, detail={"message": "Metadata không đúng lược đồ", "errors": errors})
    return await pinata.upload_json(body.content, body.name)
