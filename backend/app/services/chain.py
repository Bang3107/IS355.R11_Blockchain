"""Truy cập smart contract bằng Web3.py — Tiêu chí 2 (Web3.py) · Phụ trách: Vũ.

ABI + địa chỉ được sinh bởi `npm run deploy:*` trong blockchain/ vào app/contracts/.
Tài liệu Web3.py: https://web3py.readthedocs.io/
"""

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from web3 import Web3
from web3.contract import Contract

from app.config import get_settings
from app.schemas import CredentialOut, IssuerOut, VerificationOut

CONTRACTS_DIR = Path(__file__).resolve().parent.parent / "contracts"


@lru_cache
def get_web3() -> Web3:
    return Web3(Web3.HTTPProvider(get_settings().rpc_url, request_kwargs={"timeout": 10}))


def load_deployment(chain_id: int | None = None) -> dict[str, Any] | None:
    """Địa chỉ hợp đồng cho chain đang cấu hình (None nếu chưa deploy)."""
    chain_id = chain_id if chain_id is not None else get_settings().chain_id
    data = json.loads((CONTRACTS_DIR / "deployments.json").read_text(encoding="utf-8"))
    return data.get(str(chain_id))


def _load_abi(name: str) -> list[dict[str, Any]]:
    return json.loads((CONTRACTS_DIR / "abi" / f"{name}.json").read_text(encoding="utf-8"))


def _contract(name: str) -> Contract:
    deployment = load_deployment()
    if deployment is None:
        raise RuntimeError(
            f"Chưa có địa chỉ hợp đồng cho chainId {get_settings().chain_id} — chạy deploy trong blockchain/ trước."
        )
    # decode_tuples=True → struct trả về dạng named tuple (truy cập c.credentialNo, c.holder...)
    return get_web3().eth.contract(
        address=Web3.to_checksum_address(deployment[name]), abi=_load_abi(name), decode_tuples=True
    )


@lru_cache
def get_registry() -> Contract:
    return _contract("CredentialRegistry")


@lru_cache
def get_sbt() -> Contract:
    return _contract("CredentialSBT")


# ───────────────────────── Nghiệp vụ — TODO(vu) ─────────────────────────


def to_credential_out(raw: Any) -> CredentialOut:
    """TODO(vu): Chuyển named tuple Credential (Web3.py) → CredentialOut.

    - credentialType (int) → CREDENTIAL_TYPES[i]; bytes32 → hex "0x…" (bytes.to_0x_hex() hoặc "0x" + b.hex()).
    - Timestamp giây → datetime UTC; expiresAt/revokedAt = 0 → None.
    """
    raise NotImplementedError("TODO(vu): to_credential_out()")


def to_issuer_out(address: str, raw: Any) -> IssuerOut:
    """TODO(vu): Chuyển named tuple Issuer → IssuerOut (issuerType int → ISSUER_TYPES[i])."""
    raise NotImplementedError("TODO(vu): to_issuer_out()")


def verify_credential(credential_no: str) -> VerificationOut:
    """TODO(vu): Gọi registry.functions.verifyCredential(credential_no).call().

    - Kết quả: (isValid, status, credential) — status int → CREDENTIAL_STATUSES[i].
    - Nếu tồn tại: thêm thông tin issuer (getIssuer) + isTrustedIssuer(issuer).
    - Ghi chainId, block_number hiện tại và checked_at (UTC) để HR lưu bằng chứng kiểm tra.
    """
    raise NotImplementedError("TODO(vu): verify_credential()")


def list_holder_credentials(holder: str) -> list[CredentialOut]:
    """TODO(vu): getCredentialsByHolder(holder) → getCredential(id) cho từng id → list CredentialOut."""
    raise NotImplementedError("TODO(vu): list_holder_credentials()")


def check_ownership(holder: str, token_id: int) -> bool:
    """TODO(vu): sbt.functions.checkOwnership(holder, token_id).call()."""
    raise NotImplementedError("TODO(vu): check_ownership()")
