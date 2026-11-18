"""Lược đồ băm dữ liệu cá nhân bằng Python — khớp contract test & frontend (lib/crypto.ts).

    hash = keccak256(abi.encodePacked(bytes32 salt, string f"{label}:{value}"))

Test vector (salt = 0x11…11, 32 byte):
    CCCD "079205001234" → 0x30c29bcb0d91e2372197bc596ba1cb94df6fca8ff39c173ae78d6ff11ab3c789
    GPA  "3.45/4"       → 0x0665cc1dad35a95eb18f81e7bff1af02e032e183a95826755fb85fc5de3d42b9
"""

import re
from typing import Literal

from web3 import Web3

_SALT_RE = re.compile(r"^0x[0-9a-fA-F]{64}$")
_CITIZEN_ID_RE = re.compile(r"^\d{12}$")


def normalize_citizen_id(raw: str) -> str:
    """Chuẩn hóa số CCCD: bỏ mọi khoảng trắng, bắt buộc đúng 12 chữ số."""
    normalized = re.sub(r"\s+", "", raw)
    if not _CITIZEN_ID_RE.match(normalized):
        raise ValueError("Số CCCD phải gồm đúng 12 chữ số")
    return normalized


def personal_data_hash(salt: str, label: Literal["CCCD", "GPA"], value: str) -> str:
    """Dùng Web3.solidity_keccak tính keccak256(salt || f"{label}:{value}") dạng hex 0x…."""
    if not _SALT_RE.match(salt):
        raise ValueError("Salt phải là 32 byte dạng hex 0x… (64 ký tự hex)")
    if label not in ("CCCD", "GPA"):
        raise ValueError(f"Nhãn dữ liệu không hợp lệ: {label}")
    if not value:
        raise ValueError(f"Giá trị {label} không được rỗng")

    digest = Web3.solidity_keccak(["bytes32", "string"], [salt, f"{label}:{value}"])
    return digest.to_0x_hex()
