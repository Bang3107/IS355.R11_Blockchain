"""CLI xác thực chứng chỉ bằng Web3.py — Tiêu chí 2 · Phụ trách: Vũ.

Chạy trong thư mục backend/ (đã kích hoạt .venv):
    python -m scripts.verify_cli UIT-2026-HTTT-000001
    python -m scripts.verify_cli UIT-2026-HTTT-000001 --holder 0x90F7... --cccd 079205001234 --salt 0x1111...

Minh họa cho báo cáo: nhà tuyển dụng / hệ thống HR tự động kiểm tra hàng loạt mà không cần giao diện web.
"""

import argparse


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Xác thực chứng chỉ VeriCred trực tiếp trên blockchain (Web3.py)")
    parser.add_argument("credential_no", help="Số hiệu chứng chỉ, VD UIT-2026-HTTT-000001")
    parser.add_argument("--holder", help="Địa chỉ ví ứng viên → kiểm tra checkOwnership()")
    parser.add_argument("--cccd", help="Số CCCD ứng viên khai → so với citizenIdHash (cần --salt)")
    parser.add_argument("--gpa", help='GPA ứng viên khai, VD "3.45/4" → so với gpaHash (cần --salt)')
    parser.add_argument("--salt", help="Salt 32 byte (0x…) trong link chia sẻ của ứng viên")
    return parser


def main(argv: list[str] | None = None) -> None:
    args = build_parser().parse_args(argv)
    # TODO(vu):
    #  1. app.services.chain.verify_credential(args.credential_no) → in trạng thái, đơn vị cấp, ngày cấp.
    #  2. --holder → check_ownership(holder, credential.id).
    #  3. --cccd/--gpa + --salt → app.services.hashing.personal_data_hash() so với hash on-chain → KHỚP / KHÔNG KHỚP.
    #  4. Exit code: 0 nếu hợp lệ, 1 nếu không — để script HR dùng được trong pipeline.
    raise SystemExit(f"TODO(vu): scripts/verify_cli.py chưa hiện thực (credential_no={args.credential_no})")


if __name__ == "__main__":
    main()
