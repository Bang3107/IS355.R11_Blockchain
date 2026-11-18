"""Unit test offline cho Web3.py services và API router (Tiêu chí 2 & 4)."""

from types import SimpleNamespace

import pytest
from web3.exceptions import Web3Exception

from app.services import chain
from app.services.chain import ChainUnavailableError
from app.services.hashing import normalize_citizen_id, personal_data_hash

SALT = "0x" + "11" * 32
ISSUER_ADDR = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
HOLDER_ADDR = "0x90F79bf6EB2c4f870365E785982E1f101E93b906"
OTHER_ADDR = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"
CCCD_HASH = "0x30c29bcb0d91e2372197bc596ba1cb94df6fca8ff39c173ae78d6ff11ab3c789"
GPA_HASH = "0x0665cc1dad35a95eb18f81e7bff1af02e032e183a95826755fb85fc5de3d42b9"
DOC_HASH = "0x92d6ad396927fe134d7966dd547271b03a2daaca5c3cfb6415567876e9f66d35"


def _make_raw_cred(
    *,
    cred_id: int = 1,
    credential_no: str = "UIT-2026-HTTT-000001",
    credential_type: int = 0,
    expires_at: int = 0,
    revoked: bool = False,
    revoked_at: int = 0,
    revocation_reason: str = "",
    gpa_hash: str = GPA_HASH,
) -> SimpleNamespace:
    return SimpleNamespace(
        id=cred_id,
        credentialNo=credential_no,
        title="Bằng Kỹ sư Hệ thống thông tin",
        credentialType=credential_type,
        issuer=ISSUER_ADDR.lower(),
        holder=HOLDER_ADDR.lower(),
        issuedAt=1760000000,
        expiresAt=expires_at,
        revokedAt=revoked_at,
        revoked=revoked,
        citizenIdHash=bytes.fromhex(CCCD_HASH[2:]),
        gpaHash=bytes.fromhex(gpa_hash[2:]),
        documentHash=bytes.fromhex(DOC_HASH[2:]),
        documentCID="bafybeidoc",
        transcriptCID="bafkreitranscript",
        metadataCID="bafkreimeta",
        revocationReason=revocation_reason,
    )


def _make_raw_issuer(*, active: bool = True, issuer_type: int = 0) -> SimpleNamespace:
    return SimpleNamespace(
        name="Trường ĐH Công nghệ Thông tin - ĐHQG-HCM",
        issuerType=issuer_type,
        website="https://www.uit.edu.vn",
        active=active,
        registeredAt=1759000000,
    )


class _Call:
    def __init__(self, value):
        self._value = value

    def call(self):
        if isinstance(self._value, Exception):
            raise self._value
        return self._value


class FakeRegistry:
    def __init__(self, *, verify_result, issuer_result=None, trusted=True, holder_ids=None, creds_by_id=None):
        self._verify_result = verify_result
        self._issuer_result = issuer_result or _make_raw_issuer()
        self._trusted = trusted
        self._holder_ids = holder_ids or []
        self._creds_by_id = creds_by_id or {}
        self.functions = SimpleNamespace(
            verifyCredential=lambda _no: _Call(self._verify_result),
            getIssuer=lambda _addr: _Call(self._issuer_result),
            isTrustedIssuer=lambda _addr: _Call(self._trusted),
            getCredentialsByHolder=lambda _holder: _Call(self._holder_ids),
            getCredential=lambda cid: _Call(self._creds_by_id[cid]),
        )


class FakeSbt:
    def __init__(self, owners: dict[tuple[str, int], bool] | Exception):
        self._owners = owners
        self.functions = SimpleNamespace(checkOwnership=self._check)

    def _check(self, holder: str, token_id: int):
        if isinstance(self._owners, Exception):
            return _Call(self._owners)
        return _Call(self._owners.get((holder, token_id), False))


def _patch_chain(monkeypatch, registry, sbt=None, block_number=42):
    monkeypatch.setattr("app.services.chain.get_registry", lambda: registry)
    if sbt is not None:
        monkeypatch.setattr("app.services.chain.get_sbt", lambda: sbt)
    monkeypatch.setattr("app.services.chain.get_web3", lambda: SimpleNamespace(eth=SimpleNamespace(block_number=block_number)))


# ── Hashing ──────────────────────────────────────────────────────────────


def test_hashing_normalizes_and_validates():
    assert normalize_citizen_id(" 079 205 001 234 ") == "079205001234"
    with pytest.raises(ValueError, match="12"):
        normalize_citizen_id("079205")
    with pytest.raises(ValueError, match="32 byte"):
        personal_data_hash("0x1234", "CCCD", "079205001234")


# ── Chain Service & API ──────────────────────────────────────────────────


def test_verify_credential_valid_via_api(client, monkeypatch):
    raw_cred = _make_raw_cred()
    reg = FakeRegistry(verify_result=(True, 1, raw_cred), trusted=True)
    _patch_chain(monkeypatch, reg, block_number=105)

    res = client.get("/api/credentials/UIT-2026-HTTT-000001/verify")

    assert res.status_code == 200
    body = res.json()
    assert body["isValid"] is True
    assert body["status"] == "Valid"
    assert body["blockNumber"] == 105
    assert body["issuerTrusted"] is True
    assert body["credential"]["credentialType"] == "Degree"
    assert body["credential"]["holder"] == HOLDER_ADDR
    assert body["credential"]["expiresAt"] is None
    assert body["credential"]["citizenIdHash"] == CCCD_HASH
    assert body["issuer"]["issuerType"] == "Education"


def test_verify_credential_not_found_and_revoked(client, monkeypatch):
    empty_cred = _make_raw_cred(cred_id=0, credential_no="")
    _patch_chain(monkeypatch, FakeRegistry(verify_result=(False, 0, empty_cred)))

    res_nf = client.get("/api/credentials/UNKNOWN/verify")
    assert res_nf.status_code == 200
    assert res_nf.json()["status"] == "NotFound"
    assert res_nf.json()["credential"] is None
    assert res_nf.json()["issuer"] is None

    revoked_cred = _make_raw_cred(revoked=True, revoked_at=1761000000, revocation_reason="Sai ngành học")
    _patch_chain(
        monkeypatch,
        FakeRegistry(verify_result=(False, 2, revoked_cred), issuer_result=_make_raw_issuer(active=False), trusted=False),
    )

    res_rev = client.get("/api/credentials/UIT-2026-HTTT-000001/verify")
    body = res_rev.json()
    assert body["isValid"] is False
    assert body["status"] == "Revoked"
    assert body["issuerTrusted"] is False
    assert body["credential"]["revocationReason"] == "Sai ngành học"
    assert body["credential"]["revokedAt"] is not None


def test_list_holder_credentials_and_ownership_via_api(client, monkeypatch):
    cred1 = _make_raw_cred(cred_id=1)
    cred2 = _make_raw_cred(cred_id=2, credential_no="ABC-2026-WE-000001", credential_type=2, expires_at=1800000000)
    reg = FakeRegistry(verify_result=(False, 0, cred1), holder_ids=[1, 2], creds_by_id={1: cred1, 2: cred2})
    sbt = FakeSbt({(HOLDER_ADDR, 1): True})
    _patch_chain(monkeypatch, reg, sbt)

    res_list = client.get(f"/api/holders/{HOLDER_ADDR.lower()}/credentials")
    assert res_list.status_code == 200
    items = res_list.json()
    assert [i["credentialNo"] for i in items] == ["UIT-2026-HTTT-000001", "ABC-2026-WE-000001"]
    assert items[1]["credentialType"] == "WorkExperience"
    assert items[1]["expiresAt"] is not None

    res_own = client.get("/api/ownership", params={"holder": HOLDER_ADDR.lower(), "tokenId": 1})
    assert res_own.status_code == 200
    assert res_own.json() == {"holder": HOLDER_ADDR, "tokenId": 1, "owns": True}

    res_other = client.get("/api/ownership", params={"holder": OTHER_ADDR, "tokenId": 1})
    assert res_other.json()["owns"] is False


def test_rpc_error_raises_chain_unavailable(client, monkeypatch):
    reg = FakeRegistry(verify_result=Web3Exception("connection refused"))
    _patch_chain(monkeypatch, reg)

    res = client.get("/api/credentials/UIT-2026-HTTT-000001/verify")
    assert res.status_code == 503

    with pytest.raises(ChainUnavailableError):
        chain.verify_credential("UIT-2026-HTTT-000001")
