import copy
import json

import pytest

from app.config import REPO_ROOT
from app.schemas import UploadResponse
from app.services.metadata import metadata_errors
from app.services.pinata import get_pinata

EXAMPLES_DIR = REPO_ROOT / "shared" / "examples"
EXAMPLES = sorted(EXAMPLES_DIR.glob("metadata.*.json"))


def load_example(name: str) -> dict:
    return json.loads((EXAMPLES_DIR / name).read_text(encoding="utf-8"))


@pytest.mark.parametrize("path", EXAMPLES, ids=lambda p: p.name)
def test_examples_match_schema(path):
    assert metadata_errors(json.loads(path.read_text(encoding="utf-8"))) == []


def test_schema_blocks_personal_data_in_public_metadata():
    leaked = load_example("metadata.degree.example.json")
    leaked["credential"]["citizenId"] = "079205001234"

    assert any("citizenId" in error for error in metadata_errors(leaked))


def test_degree_requires_program_and_work_experience_requires_employment():
    degree = load_example("metadata.degree.example.json")
    del degree["credential"]["program"]
    work = load_example("metadata.work-experience.example.json")
    del work["credential"]["employment"]

    assert any("program" in error for error in metadata_errors(degree))
    assert any("employment" in error for error in metadata_errors(work))


class FakePinata:
    """Thay Pinata thật khi test router — không gọi mạng."""

    def __init__(self):
        self.uploaded: list[dict] = []

    async def upload_json(self, content, name, uploader=None):
        self.uploaded.append(content)
        return UploadResponse(cid="bafkreifake", size=1, sha256="0x" + "0" * 64, gateway_url="http://gw/bafkreifake")


def test_upload_json_validates_before_pinning(client, as_issuer):
    fake = FakePinata()
    client.app.dependency_overrides[get_pinata] = lambda: fake

    bad = copy.deepcopy(load_example("metadata.degree.example.json"))
    bad["credential"]["gpa"] = "3.45/4"
    res_bad = client.post("/api/ipfs/json", json={"name": "bad", "content": bad})
    res_ok = client.post("/api/ipfs/json", json={"name": "ok", "content": load_example("metadata.degree.example.json")})

    assert res_bad.status_code == 422
    assert res_ok.status_code == 200
    assert res_ok.json()["gatewayUrl"] == "http://gw/bafkreifake"
    assert len(fake.uploaded) == 1


def test_upload_requires_pinata_jwt(client, as_issuer, monkeypatch):
    monkeypatch.setattr("app.services.pinata.get_settings", lambda: type("S", (), {"pinata_jwt": None})())

    res = client.post("/api/ipfs/json", json={"name": "x", "content": load_example("metadata.degree.example.json")})

    assert res.status_code == 503
