"""Lược đồ băm dữ liệu cá nhân bằng Python — phải khớp contract test & frontend (lib/crypto.ts).

    hash = keccak256(abi.encodePacked(bytes32 salt, string f"{label}:{value}"))

Test vector (salt = 0x11…11, 32 byte):
    CCCD "079205001234" → 0x30c29bcb0d91e2372197bc596ba1cb94df6fca8ff39c173ae78d6ff11ab3c789
    GPA  "3.45/4"       → 0x0665cc1dad35a95eb18f81e7bff1af02e032e183a95826755fb85fc5de3d42b9
"""

from typing import Literal


def personal_data_hash(salt: str, label: Literal["CCCD", "GPA"], value: str) -> str:
    """TODO(vu): Dùng Web3.solidity_keccak(["bytes32", "string"], [salt, f"{label}:{value}"]) và trả về hex 0x…

    Dùng trong scripts/verify_cli.py để đối chiếu CCCD/GPA ứng viên khai với hash on-chain.
    """
    raise NotImplementedError("TODO(vu): personal_data_hash()")
