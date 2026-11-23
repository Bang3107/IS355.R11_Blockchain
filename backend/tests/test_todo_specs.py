"""Đặc tả test cho các phần nghiệp vụ — hash vector luôn chạy, test tích hợp thật tự chạy khi đủ môi trường."""

import pytest

SALT = "0x" + "11" * 32


def test_personal_data_hash_matches_contract_vectors():
    from app.services.hashing import personal_data_hash

    assert personal_data_hash(SALT, "CCCD", "079205001234") == (
        "0x30c29bcb0d91e2372197bc596ba1cb94df6fca8ff39c173ae78d6ff11ab3c789"
    )
    assert personal_data_hash(SALT, "GPA", "3.45/4") == (
        "0x0665cc1dad35a95eb18f81e7bff1af02e032e183a95826755fb85fc5de3d42b9"
    )


def _has_seeded_local_node() -> bool:
    from app.services.chain import get_registry, get_web3

    try:
        w3 = get_web3()
        if not w3.is_connected():
            return False
        return bool(get_registry().functions.isCredentialNoUsed("UIT-2026-HTTT-000001").call())
    except Exception:
        return False


@pytest.mark.skipif(
    not _has_seeded_local_node(),
    reason="Cần `npm run node` + `deploy:local` + `seed:local` đang chạy (CI không bật node)",
)
def test_verify_seeded_credential_via_api(client):
    res = client.get("/api/credentials/UIT-2026-HTTT-000001/verify")

    assert res.status_code == 200
    body = res.json()
    assert body["isValid"] is True
    assert body["status"] == "Valid"
    assert body["credential"]["holder"] == "0x90F79bf6EB2c4f870365E785982E1f101E93b906"
    assert body["issuer"]["issuerType"] == "Education"

    owner = client.get(
        "/api/ownership", params={"holder": body["credential"]["holder"], "tokenId": body["credential"]["id"]}
    )
    assert owner.json()["owns"] is True


def _has_pinata_jwt() -> bool:
    from app.config import get_settings

    jwt = get_settings().pinata_jwt
    return jwt is not None and bool(jwt.get_secret_value())


@pytest.mark.skipif(not _has_pinata_jwt(), reason="Gọi Pinata thật — cần PINATA_JWT trong backend/.env (CI không có)")
def test_upload_small_file_to_pinata(client, as_issuer):
    res = client.post("/api/ipfs/file", files={"file": ("hello.txt", b"VeriCred", "application/octet-stream")})

    assert res.status_code == 200
    body = res.json()
    assert body["cid"].startswith(("bafk", "Qm"))
    assert body["sha256"] == "0x" + __import__("hashlib").sha256(b"VeriCred").hexdigest()
