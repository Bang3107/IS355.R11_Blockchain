"""Kiểm soát truy cập tài nguyên IPFS theo vai trò (RBAC) — Tiêu chí 3 · Phụ trách: Bảo.

Chỉ ví đang có vai trò đơn vị phát hành (`isTrustedIssuer()` trên CredentialRegistry, tức ISSUER_ROLE
còn hiệu lực) mới được upload file / metadata lên IPFS qua backend.

Cách chứng minh quyền — client ký thông điệp có thời gian bằng ví (EIP-191 `personal_sign`), gửi 3 header:
    X-Upload-Address    địa chỉ ví (0x…)
    X-Upload-Issued-At  thời điểm ký (Unix giây)
    X-Upload-Signature  chữ ký 65 byte (hex 0x…)
Backend dựng lại đúng thông điệp (build_upload_message), khôi phục địa chỉ từ chữ ký, kiểm tra
còn hạn rồi hỏi hợp đồng. Không cần lưu phiên/mật khẩu — vai trò lấy trực tiếp từ blockchain, nên
quản trị gỡ quyền một đơn vị là đơn vị đó mất quyền upload ngay.

    Thiếu / sai chữ ký, hết hạn    → 401
    Ví không phải đơn vị phát hành → 403
    Không hỏi được blockchain      → 503
"""

import logging
import time
from typing import Annotated

from eth_account import Account
from eth_account.messages import encode_defunct
from fastapi import Header, HTTPException
from web3 import Web3

from app.config import get_settings
from app.services.chain import ChainUnavailableError, get_registry

logger = logging.getLogger(__name__)

# Cho phép đồng hồ máy client nhanh hơn server tối đa 60 giây
CLOCK_SKEW_SECONDS = 60


def build_upload_message(address: str, chain_id: int, issued_at: int) -> str:
    """Thông điệp ví ký — PHẢI trùng từng ký tự với buildUploadAuthMessage() trong frontend/src/lib/ipfs.ts."""
    return (
        "VeriCred: xác nhận quyền upload lên IPFS\n"
        f"Ví: {Web3.to_checksum_address(address)}\n"
        f"Chain ID: {chain_id}\n"
        f"Thời điểm: {issued_at}"
    )


def recover_signer(message: str, signature: str) -> str:
    """Địa chỉ (checksum) đã ký `message` theo EIP-191; ném ValueError nếu chữ ký hỏng."""
    return Account.recover_message(encode_defunct(text=message), signature=signature)


def is_trusted_issuer(address: str) -> bool:
    try:
        return bool(get_registry().functions.isTrustedIssuer(address).call())
    except ChainUnavailableError:
        raise
    except Exception as exc:  # lỗi RPC/mạng
        logger.warning("Không hỏi được isTrustedIssuer: %s", type(exc).__name__)
        raise ChainUnavailableError("Không kết nối được blockchain để kiểm tra quyền upload") from exc


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(status_code=401, detail=detail, headers={"WWW-Authenticate": "VeriCred-Signature"})


def require_issuer(
    x_upload_address: Annotated[str | None, Header()] = None,
    x_upload_issued_at: Annotated[str | None, Header()] = None,
    x_upload_signature: Annotated[str | None, Header()] = None,
) -> str:
    """FastAPI dependency — trả về địa chỉ ví đơn vị phát hành đã được xác thực."""
    if not (x_upload_address and x_upload_issued_at and x_upload_signature):
        raise _unauthorized("Cần ký xác nhận bằng ví đơn vị phát hành (MetaMask) trước khi upload")

    try:
        address = Web3.to_checksum_address(x_upload_address.strip())
        issued_at = int(x_upload_issued_at.strip())
    except ValueError as exc:
        raise _unauthorized("Header xác thực upload không hợp lệ") from exc

    settings = get_settings()
    now = int(time.time())
    if issued_at > now + CLOCK_SKEW_SECONDS:
        raise _unauthorized("Thời điểm ký nằm ở tương lai — kiểm tra lại đồng hồ máy")
    if now - issued_at > settings.upload_auth_ttl_seconds:
        raise _unauthorized("Chữ ký xác nhận upload đã hết hạn, vui lòng ký lại")

    message = build_upload_message(address, settings.chain_id, issued_at)
    try:
        signer = recover_signer(message, x_upload_signature.strip())
    except Exception as exc:
        raise _unauthorized("Chữ ký không hợp lệ") from exc
    if signer != address:
        raise _unauthorized("Chữ ký không khớp với địa chỉ ví khai báo")

    try:
        trusted = is_trusted_issuer(address)
    except ChainUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    if not trusted:
        raise HTTPException(
            status_code=403,
            detail="Ví này không phải đơn vị phát hành đang được định danh — không có quyền upload lên IPFS",
        )
    return address
