"""CLI xác thực chứng chỉ bằng Web3.py — Tiêu chí 2 & 4 · Phụ trách: Vũ.

Chạy trong thư mục backend/ (đã kích hoạt .venv):
    python -m scripts.verify_cli UIT-2026-HTTT-000001
    python -m scripts.verify_cli UIT-2026-HTTT-000001 --holder 0x90F7... --cccd 079205001234 --salt 0x1111...

Minh họa cho báo cáo: nhà tuyển dụng / hệ thống HR tự động kiểm tra hàng loạt mà không cần giao diện web.
"""

import argparse
import sys

from web3 import Web3

from app.services import chain
from app.services.chain import ChainUnavailableError
from app.services.hashing import normalize_citizen_id, personal_data_hash

ZERO_HASH = "0x" + "0" * 64
STATUS_LABELS = {
    "Valid": "HỢP LỆ",
    "Revoked": "ĐÃ THU HỒI",
    "Expired": "HẾT HẠN",
    "NotFound": "KHÔNG TỒN TẠI",
}


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Xác thực chứng chỉ VeriCred trực tiếp trên blockchain (Web3.py)")
    parser.add_argument("credential_no", help="Số hiệu chứng chỉ, VD UIT-2026-HTTT-000001")
    parser.add_argument("--holder", help="Địa chỉ ví ứng viên → kiểm tra checkOwnership()")
    parser.add_argument("--cccd", help="Số CCCD ứng viên khai → so với citizenIdHash (cần --salt)")
    parser.add_argument("--gpa", help='GPA ứng viên khai, VD "3.45/4" → so với gpaHash (cần --salt)')
    parser.add_argument("--salt", help="Salt 32 byte (0x…) trong link chia sẻ của ứng viên")
    return parser


def _ensure_utf8_stdout() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def run_cli(argv: list[str] | None = None) -> int:
    """Thực thi quy trình xác thực và trả về exit code (0 = hợp lệ, 1 = không hợp lệ / lỗi)."""
    _ensure_utf8_stdout()
    args = build_parser().parse_args(argv)

    if (args.cccd or args.gpa) and not args.salt:
        print("Lỗi: cần truyền kèm --salt khi đối chiếu --cccd hoặc --gpa.")
        return 1

    if args.holder and not Web3.is_address(args.holder):
        print(f"Lỗi: địa chỉ ví không hợp lệ: {args.holder}")
        return 1

    try:
        result = chain.verify_credential(args.credential_no)
    except ChainUnavailableError as exc:
        print(f"Lỗi kết nối blockchain: {exc}")
        return 1

    print(f"Số hiệu    : {result.credential_no}")
    print(f"Trạng thái : {STATUS_LABELS.get(result.status, result.status)} ({result.status})")
    print(f"Chain ID   : {result.chain_id} (block #{result.block_number})")

    cred = result.credential
    if cred is None:
        return 1

    print(f"Văn bằng   : {cred.title} [{cred.credential_type}] (tokenId #{cred.id})")
    print(f"Ngày cấp   : {cred.issued_at.isoformat()}")
    if cred.expires_at is not None:
        print(f"Hết hạn    : {cred.expires_at.isoformat()}")
    if cred.revoked:
        print(f"Thu hồi lúc: {cred.revoked_at.isoformat() if cred.revoked_at else 'N/A'} — Lý do: {cred.revocation_reason}")

    if result.issuer is not None:
        trust_note = "Tin cậy" if result.issuer_trusted else "CẢNH BÁO: đã bị gỡ quyền phát hành"
        print(f"Đơn vị cấp : {result.issuer.name} ({result.issuer.issuer_type}) [{trust_note}]")
        print(f"Ví issuer  : {result.issuer.address}")

    all_checks_ok = result.is_valid

    if args.holder:
        holder_cs = Web3.to_checksum_address(args.holder)
        try:
            owns_sbt = chain.check_ownership(holder_cs, cred.id)
        except ChainUnavailableError as exc:
            print(f"Lỗi kiểm tra SBT: {exc}")
            return 1
        label = "KHỚP (đang nắm giữ SBT)" if owns_sbt else f"KHÔNG KHỚP (chủ thực tế: {cred.holder})"
        print(f"SBT Owner  : {holder_cs} → {label}")
        if not owns_sbt:
            all_checks_ok = False

    if args.cccd:
        try:
            normalized_cccd = normalize_citizen_id(args.cccd)
            cccd_hash = personal_data_hash(args.salt, "CCCD", normalized_cccd)
        except ValueError as exc:
            print(f"Lỗi CCCD/salt: {exc}")
            return 1
        matched = cccd_hash.lower() == cred.citizen_id_hash.lower()
        print(f"CCCD       : {'KHỚP' if matched else 'KHÔNG KHỚP'}")
        if not matched:
            all_checks_ok = False

    if args.gpa:
        try:
            gpa_hash = personal_data_hash(args.salt, "GPA", args.gpa.strip())
        except ValueError as exc:
            print(f"Lỗi GPA/salt: {exc}")
            return 1
        if cred.gpa_hash.lower() == ZERO_HASH:
            matched = False
            print("GPA        : KHÔNG KHỚP (chứng chỉ không lưu gpaHash on-chain)")
        else:
            matched = gpa_hash.lower() == cred.gpa_hash.lower()
            print(f"GPA        : {'KHỚP' if matched else 'KHÔNG KHỚP'}")
        if not matched:
            all_checks_ok = False

    return 0 if all_checks_ok else 1


def main(argv: list[str] | None = None) -> None:
    raise SystemExit(run_cli(argv))


if __name__ == "__main__":
    main()
