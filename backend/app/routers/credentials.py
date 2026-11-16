"""API xác thực cho hệ thống HR / bên thứ ba (đọc on-chain bằng Web3.py) · Phụ trách: Vũ."""

from collections.abc import Callable
from typing import Annotated, TypeVar

from fastapi import APIRouter, HTTPException, Query
from web3 import Web3

from app.schemas import CredentialOut, OwnershipOut, VerificationOut
from app.services import chain
from app.services.chain import ChainUnavailableError

router = APIRouter()
T = TypeVar("T")


def _checksum(address: str) -> str:
    if not Web3.is_address(address):
        raise HTTPException(status_code=400, detail=f"Địa chỉ ví không hợp lệ: {address}")
    return Web3.to_checksum_address(address)


def _call_chain(fn: Callable[[], T]) -> T:
    try:
        return fn()
    except ChainUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get(
    "/credentials/{credential_no}/verify",
    response_model=VerificationOut,
    summary="verifyCredential() — chứng chỉ có hợp lệ và còn hiệu lực không",
)
def verify_credential(credential_no: str) -> VerificationOut:
    return _call_chain(lambda: chain.verify_credential(credential_no))


@router.get(
    "/holders/{address}/credentials",
    response_model=list[CredentialOut],
    summary="Danh sách chứng chỉ của một ví (User Portfolio)",
)
def holder_credentials(address: str) -> list[CredentialOut]:
    checksummed = _checksum(address)
    return _call_chain(lambda: chain.list_holder_credentials(checksummed))


@router.get("/ownership", response_model=OwnershipOut, summary="checkOwnership() — ví có nắm giữ SBT không")
def ownership(holder: str, token_id: Annotated[int, Query(alias="tokenId", ge=1)]) -> OwnershipOut:
    checksummed = _checksum(holder)
    owns = _call_chain(lambda: chain.check_ownership(checksummed, token_id))
    return OwnershipOut(holder=checksummed, token_id=token_id, owns=owns)
