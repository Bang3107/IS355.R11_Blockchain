"""Unit test offline cho CLI scripts/verify_cli.py (Web3.py)."""

from datetime import datetime, timezone

from app.schemas import CredentialOut, IssuerOut, VerificationOut
from app.services.chain import ChainUnavailableError
from scripts import verify_cli

SALT = "0x" + "11" * 32
ISSUER_ADDR = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
HOLDER_ADDR = "0x90F79bf6EB2c4f870365E785982E1f101E93b906"
OTHER_ADDR = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"
CCCD_HASH = "0x30c29bcb0d91e2372197bc596ba1cb94df6fca8ff39c173ae78d6ff11ab3c789"
GPA_HASH = "0x0665cc1dad35a95eb18f81e7bff1af02e032e183a95826755fb85fc5de3d42b9"
DOC_HASH = "0x92d6ad396927fe134d7966dd547271b03a2daaca5c3cfb6415567876e9f66d35"


def _sample_verification(*, is_valid: bool = True, status: str = "Valid", gpa_hash: str = GPA_HASH) -> VerificationOut:
    now = datetime(2026, 11, 16, 12, 0, tzinfo=timezone.utc)
    cred = (
        None
        if status == "NotFound"
        else CredentialOut(
            id=1,
            credential_no="UIT-2026-HTTT-000001",
            title="Bằng Kỹ sư Hệ thống thông tin",
            credential_type="Degree",
            issuer=ISSUER_ADDR,
            holder=HOLDER_ADDR,
            issued_at=now,
            expires_at=None,
            revoked=status == "Revoked",
            revoked_at=now if status == "Revoked" else None,
            revocation_reason="Sai thông tin" if status == "Revoked" else "",
            citizen_id_hash=CCCD_HASH,
            gpa_hash=gpa_hash,
            document_hash=DOC_HASH,
            document_cid="bafybeidoc",
            transcript_cid="bafkreitranscript",
            metadata_cid="bafkreimeta",
        )
    )
    issuer = (
        None
        if cred is None
        else IssuerOut(
            address=ISSUER_ADDR,
            name="Trường ĐH Công nghệ Thông tin - ĐHQG-HCM",
            issuer_type="Education",
            website="https://www.uit.edu.vn",
            active=True,
            registered_at=now,
        )
    )
    return VerificationOut(
        credential_no="UIT-2026-HTTT-000001",
        is_valid=is_valid,
        status=status,
        credential=cred,
        issuer=issuer,
        issuer_trusted=True if cred else None,
        chain_id=31337,
        block_number=42,
        checked_at=now,
    )


def test_verify_cli_all_checks_pass(monkeypatch, capsys):
    monkeypatch.setattr("scripts.verify_cli.chain.verify_credential", lambda _no: _sample_verification())
    monkeypatch.setattr("scripts.verify_cli.chain.check_ownership", lambda h, tid: h == HOLDER_ADDR and tid == 1)

    code = verify_cli.run_cli(
        [
            "UIT-2026-HTTT-000001",
            "--holder",
            HOLDER_ADDR,
            "--cccd",
            "079 205 001 234",
            "--gpa",
            "3.45/4",
            "--salt",
            SALT,
        ]
    )
    out = capsys.readouterr().out
    assert code == 0
    assert "HỢP LỆ" in out
    assert "KHỚP (đang nắm giữ SBT)" in out
    assert "CCCD       : KHỚP" in out
    assert "GPA        : KHỚP" in out


def test_verify_cli_rejects_mismatches_and_errors(monkeypatch):
    monkeypatch.setattr("scripts.verify_cli.chain.verify_credential", lambda _no: _sample_verification())
    monkeypatch.setattr("scripts.verify_cli.chain.check_ownership", lambda h, tid: h == HOLDER_ADDR and tid == 1)

    assert verify_cli.run_cli(["UIT-2026-HTTT-000001", "--cccd", "079205001234"]) == 1
    assert verify_cli.run_cli(["UIT-2026-HTTT-000001", "--holder", "bad-address"]) == 1
    assert verify_cli.run_cli(["UIT-2026-HTTT-000001", "--holder", OTHER_ADDR]) == 1
    assert verify_cli.run_cli(["UIT-2026-HTTT-000001", "--cccd", "079205001235", "--salt", SALT]) == 1
    assert verify_cli.run_cli(["UIT-2026-HTTT-000001", "--gpa", "3.90/4", "--salt", SALT]) == 1

    monkeypatch.setattr(
        "scripts.verify_cli.chain.verify_credential",
        lambda _no: _sample_verification(is_valid=False, status="Revoked"),
    )
    assert verify_cli.run_cli(["UIT-2026-HTTT-000001"]) == 1

    def broken(_no: str):
        raise ChainUnavailableError("RPC tắt")

    monkeypatch.setattr("scripts.verify_cli.chain.verify_credential", broken)
    assert verify_cli.run_cli(["UIT-2026-HTTT-000001"]) == 1
