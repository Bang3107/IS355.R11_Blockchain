"""Truy cập smart contract bằng Web3.py — Tiêu chí 2 & 4 (Web3.py) · Phụ trách: Vũ.

ABI + địa chỉ được sinh bởi `npm run deploy:*` trong blockchain/ vào app/contracts/.
Tài liệu Web3.py: https://web3py.readthedocs.io/
"""

import json
import logging
from collections.abc import Callable
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any, TypeVar

from requests import RequestException
from web3 import Web3
from web3.contract import Contract
from web3.exceptions import ContractLogicError, Web3Exception

from app.config import get_settings
from app.schemas import (
    CREDENTIAL_STATUSES,
    CREDENTIAL_TYPES,
    ISSUER_TYPES,
    CredentialOut,
    IssuerOut,
    VerificationOut,
)

CONTRACTS_DIR = Path(__file__).resolve().parent.parent / "contracts"
logger = logging.getLogger(__name__)
T = TypeVar("T")


class ChainUnavailableError(RuntimeError):
    """Không kết nối được tới RPC node hoặc hợp đồng chưa được deploy cho chain hiện tại."""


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
        raise ChainUnavailableError(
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


def _bytes32_to_hex(value: bytes | bytearray | str) -> str:
    if isinstance(value, str):
        return value.lower() if value.startswith("0x") else f"0x{value.lower()}"
    return "0x" + bytes(value).hex()


def _ts_to_datetime(ts: int) -> datetime:
    return datetime.fromtimestamp(int(ts), tz=timezone.utc)


def _ts_to_optional_datetime(ts: int) -> datetime | None:
    return None if int(ts) == 0 else _ts_to_datetime(ts)


def _rpc_call(action: Callable[[], T], context: str) -> T:
    try:
        return action()
    except ChainUnavailableError:
        raise
    except ContractLogicError as exc:
        raise RuntimeError(f"Hợp đồng từ chối lời gọi {context}: {exc}") from exc
    except (OSError, RequestException, Web3Exception) as exc:
        logger.warning("Lỗi kết nối blockchain khi gọi %s: %s", context, type(exc).__name__)
        raise ChainUnavailableError(f"Không kết nối được tới blockchain RPC khi gọi {context}") from exc


def to_credential_out(raw: Any) -> CredentialOut:
    """Chuyển named tuple Credential (Web3.py) → CredentialOut."""
    cred_type_idx = int(raw.credentialType)
    if not 0 <= cred_type_idx < len(CREDENTIAL_TYPES):
        raise ValueError(f"credentialType không hợp lệ từ contract: {cred_type_idx}")

    return CredentialOut(
        id=int(raw.id),
        credential_no=str(raw.credentialNo),
        title=str(raw.title),
        credential_type=CREDENTIAL_TYPES[cred_type_idx],
        issuer=Web3.to_checksum_address(raw.issuer),
        holder=Web3.to_checksum_address(raw.holder),
        issued_at=_ts_to_datetime(raw.issuedAt),
        expires_at=_ts_to_optional_datetime(raw.expiresAt),
        revoked=bool(raw.revoked),
        revoked_at=_ts_to_optional_datetime(raw.revokedAt),
        revocation_reason=str(raw.revocationReason),
        citizen_id_hash=_bytes32_to_hex(raw.citizenIdHash),
        gpa_hash=_bytes32_to_hex(raw.gpaHash),
        document_hash=_bytes32_to_hex(raw.documentHash),
        document_cid=str(raw.documentCID),
        transcript_cid=str(raw.transcriptCID),
        metadata_cid=str(raw.metadataCID),
    )


def to_issuer_out(address: str, raw: Any) -> IssuerOut:
    """Chuyển named tuple Issuer (Web3.py) → IssuerOut."""
    issuer_type_idx = int(raw.issuerType)
    if not 0 <= issuer_type_idx < len(ISSUER_TYPES):
        raise ValueError(f"issuerType không hợp lệ từ contract: {issuer_type_idx}")

    return IssuerOut(
        address=Web3.to_checksum_address(address),
        name=str(raw.name),
        issuer_type=ISSUER_TYPES[issuer_type_idx],
        website=str(raw.website),
        active=bool(raw.active),
        registered_at=_ts_to_optional_datetime(raw.registeredAt),
    )


def verify_credential(credential_no: str) -> VerificationOut:
    """Gọi CredentialRegistry.verifyCredential(credential_no) kèm thông tin issuer & block."""
    registry = get_registry()
    is_valid, status_idx, raw_cred = _rpc_call(
        lambda: registry.functions.verifyCredential(credential_no).call(),
        "verifyCredential",
    )

    status_code = int(status_idx)
    if not 0 <= status_code < len(CREDENTIAL_STATUSES):
        raise ValueError(f"status không hợp lệ từ contract: {status_code}")
    status = CREDENTIAL_STATUSES[status_code]

    credential: CredentialOut | None = None
    issuer: IssuerOut | None = None
    issuer_trusted: bool | None = None

    if status != "NotFound" and int(raw_cred.id) != 0:
        credential = to_credential_out(raw_cred)
        raw_issuer = _rpc_call(
            lambda: registry.functions.getIssuer(credential.issuer).call(),
            "getIssuer",
        )
        issuer = to_issuer_out(credential.issuer, raw_issuer)
        issuer_trusted = bool(
            _rpc_call(
                lambda: registry.functions.isTrustedIssuer(credential.issuer).call(),
                "isTrustedIssuer",
            )
        )

    block_number = int(_rpc_call(lambda: get_web3().eth.block_number, "eth.block_number"))
    return VerificationOut(
        credential_no=credential_no,
        is_valid=bool(is_valid),
        status=status,
        credential=credential,
        issuer=issuer,
        issuer_trusted=issuer_trusted,
        chain_id=get_settings().chain_id,
        block_number=block_number,
        checked_at=datetime.now(timezone.utc),
    )


def list_holder_credentials(holder: str) -> list[CredentialOut]:
    """Lấy toàn bộ chứng chỉ của một ví qua getCredentialsByHolder() → getCredential()."""
    holder_cs = Web3.to_checksum_address(holder)
    registry = get_registry()
    ids = _rpc_call(
        lambda: registry.functions.getCredentialsByHolder(holder_cs).call(),
        "getCredentialsByHolder",
    )

    credentials: list[CredentialOut] = []
    for cred_id in ids:
        raw_cred = _rpc_call(
            lambda cid=cred_id: registry.functions.getCredential(int(cid)).call(),
            "getCredential",
        )
        credentials.append(to_credential_out(raw_cred))
    return credentials


def check_ownership(holder: str, token_id: int) -> bool:
    """Gọi CredentialSBT.checkOwnership(holder, token_id)."""
    holder_cs = Web3.to_checksum_address(holder)
    sbt = get_sbt()
    return bool(
        _rpc_call(
            lambda: sbt.functions.checkOwnership(holder_cs, int(token_id)).call(),
            "checkOwnership",
        )
    )
