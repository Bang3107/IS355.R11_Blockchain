"""Kiểm tra metadata JSON theo lược đồ chung trước khi pin lên IPFS."""

import json
from functools import lru_cache
from typing import Any

from jsonschema import Draft202012Validator

from app.config import REPO_ROOT

SCHEMA_PATH = REPO_ROOT / "shared" / "schemas" / "credential-metadata.schema.json"


@lru_cache
def _validator() -> Draft202012Validator:
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema)


def metadata_errors(content: dict[str, Any]) -> list[str]:
    """Danh sách lỗi (rỗng nếu hợp lệ), dạng "đường_dẫn: thông báo"."""
    errors = sorted(_validator().iter_errors(content), key=lambda e: list(e.path))
    return [f"{'/'.join(map(str, e.path)) or '(gốc)'}: {e.message}" for e in errors]
