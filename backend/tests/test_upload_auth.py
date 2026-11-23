"""RBAC cho tài nguyên IPFS: chỉ ví đơn vị phát hành mới upload được (app/services/upload_auth.py).

Không cần blockchain: isTrustedIssuer() được thay bằng hàm giả; chữ ký là chữ ký thật (eth_account)
bằng khóa công khai của Hardhat — chỉ dùng cho test.
"""

import time

import pytest
from eth_account import Account
from eth_account.messages import encode_defunct

from app.config import get_settings
from app.schemas import UploadResponse
from app.services.chain import ChainUnavailableError
from app.services.pinata import get_pinata
from app.services.upload_auth import build_upload_message, recover_signer

ISSUER = Account.from_key("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d")  # Hardhat #1
STRANGER = Account.from_key("0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a")  # Hardhat #2

# Vector dùng chung với frontend/src/lib/ipfs.test.ts — chữ ký do ethers.Wallet.signMessage() tạo
VECTOR_ISSUED_AT = 1764000000
VECTOR_CHAIN_ID = 11155111
VECTOR_SIGNATURE = (
    "0x4b8516e62824dc429eee2a0980355de5fc5ea4fb9874c88e3e66f3a30f29b7d5"
    "0fcebf010a4dcc3edffffd81d8f9b46fa4cb0c68dbaab728b5f53e712b0e6d9d1c"
)

METADATA = {"name": "x"}  # sai lược đồ — vẫn phải bị chặn 401 TRƯỚC bước validate
PDF = ("bang.pdf", b"%PDF-1.7 VeriCred", "application/pdf")


def signed_headers(account, issued_at: int | None = None, chain_id: int | None = None, address: str | None = None):
    issued_at = int(time.time()) if issued_at is None else issued_at
    chain_id = get_settings().chain_id if chain_id is None else chain_id
    message = build_upload_message(account.address, chain_id, issued_at)
    signature = account.sign_message(encode_defunct(text=message)).signature.to_0x_hex()
    return {
        "X-Upload-Address": address or account.address,
        "X-Upload-Issued-At": str(issued_at),
        "X-Upload-Signature": signature,
    }


class FakePinata:
    def __init__(self):
        self.uploaders: list[str | None] = []

    async def upload_file(self, data, filename, content_type, uploader=None):
        self.uploaders.append(uploader)
        return UploadResponse(cid="bafkreifake", size=len(data), sha256="0x" + "0" * 64, gateway_url="http://gw/x")


@pytest.fixture
def pinata(client, monkeypatch):
    fake = FakePinata()
    client.app.dependency_overrides[get_pinata] = lambda: fake
    monkeypatch.setattr("app.services.upload_auth.is_trusted_issuer", lambda address: address == ISSUER.address)
    return fake


def upload(client, headers):
    return client.post("/api/ipfs/file", files={"file": PDF}, headers=headers)


def test_message_matches_frontend_vector():
    message = build_upload_message(ISSUER.address.lower(), VECTOR_CHAIN_ID, VECTOR_ISSUED_AT)

    assert message == (
        "VeriCred: xác nhận quyền upload lên IPFS\n"
        "Ví: 0x70997970C51812dc3A010C7d01b50e0d17dc79C8\n"
        "Chain ID: 11155111\n"
        "Thời điểm: 1764000000"
    )
    assert recover_signer(message, VECTOR_SIGNATURE) == ISSUER.address


def test_issuer_with_valid_signature_can_upload(client, pinata):
    res = upload(client, signed_headers(ISSUER))

    assert res.status_code == 200, res.text
    assert pinata.uploaders == [ISSUER.address]


def test_json_upload_also_requires_issuer(client, pinata):
    res = client.post("/api/ipfs/json", json={"name": "x", "content": METADATA})

    assert res.status_code == 401


def test_missing_headers_is_401(client, pinata):
    res = upload(client, {})

    assert res.status_code == 401
    assert "ký xác nhận" in res.json()["detail"]
    assert pinata.uploaders == []


def test_wallet_without_issuer_role_is_403(client, pinata):
    res = upload(client, signed_headers(STRANGER))

    assert res.status_code == 403
    assert pinata.uploaders == []


def test_expired_signature_is_401(client, pinata):
    old = int(time.time()) - get_settings().upload_auth_ttl_seconds - 1

    res = upload(client, signed_headers(ISSUER, issued_at=old))

    assert res.status_code == 401
    assert "hết hạn" in res.json()["detail"]


def test_signature_from_future_is_401(client, pinata):
    res = upload(client, signed_headers(ISSUER, issued_at=int(time.time()) + 3600))

    assert res.status_code == 401


def test_stranger_cannot_impersonate_issuer_address(client, pinata):
    """Kẻ lạ ký bằng ví mình nhưng khai địa chỉ của đơn vị phát hành."""
    res = upload(client, signed_headers(STRANGER, address=ISSUER.address))

    assert res.status_code == 401
    assert pinata.uploaders == []


def test_signature_for_another_chain_is_rejected(client, pinata):
    res = upload(client, signed_headers(ISSUER, chain_id=1))

    assert res.status_code == 401


@pytest.mark.parametrize(
    "headers",
    [
        {"X-Upload-Address": "khong-phai-dia-chi", "X-Upload-Issued-At": "1", "X-Upload-Signature": "0x00"},
        {"X-Upload-Address": ISSUER.address, "X-Upload-Issued-At": "abc", "X-Upload-Signature": "0x00"},
        {"X-Upload-Address": ISSUER.address, "X-Upload-Issued-At": str(int(time.time())), "X-Upload-Signature": "0x1234"},
    ],
)
def test_malformed_headers_are_401(client, pinata, headers):
    assert upload(client, headers).status_code == 401


def test_chain_unavailable_is_503(client, pinata, monkeypatch):
    def down(_address):
        raise ChainUnavailableError("RPC lỗi")

    monkeypatch.setattr("app.services.upload_auth.is_trusted_issuer", down)

    assert upload(client, signed_headers(ISSUER)).status_code == 503
