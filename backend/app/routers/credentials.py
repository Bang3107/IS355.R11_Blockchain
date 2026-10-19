"""API xác thực cho hệ thống HR / bên thứ ba (đọc on-chain bằng Web3.py) · Phụ trách: Vũ."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from web3 import Web3

from app.schemas import CredentialOut, OwnershipOut, VerificationOut
from app.services import chain

router = APIRouter()


def _checksum(address: str) -> str:
    if not Web3.is_address(address):
        raise HTTPException(status_code=400, detail=f"Địa chỉ ví không hợp lệ: {address}")
    return Web3.to_checksum_address(address)


@router.get(
    "/credentials/{credential_no}/verify",
    response_model=VerificationOut,
    summary="verifyCredential() — chứng chỉ có hợp lệ và còn hiệu lực không",
)
def verify_credential(credential_no: str) -> VerificationOut:
    return chain.verify_credential(credential_no)


@router.get(
    "/holders/{address}/credentials",
    response_model=list[CredentialOut],
    summary="Danh sách chứng chỉ của một ví (User Portfolio)",
)
def holder_credentials(address: str) -> list[CredentialOut]:
    return chain.list_holder_credentials(_checksum(address))


@router.get("/ownership", response_model=OwnershipOut, summary="checkOwnership() — ví có nắm giữ SBT không")
def ownership(holder: str, token_id: Annotated[int, Query(alias="tokenId", ge=1)]) -> OwnershipOut:
    holder = _checksum(holder)
    return OwnershipOut(holder=holder, token_id=token_id, owns=chain.check_ownership(holder, token_id))
