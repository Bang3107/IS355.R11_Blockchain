"""Test upload IPFS (Tiêu chí 3) — không gọi Pinata thật: dùng httpx.MockTransport / FakePinata."""

import asyncio
import hashlib
import json

import httpx
import pytest
from fastapi import HTTPException

from app.schemas import UploadResponse
from app.services.pinata import PINATA_UPLOAD_URL, PinataClient, get_pinata

PDF_BYTES = b"%PDF-1.7\nVeriCred sample diploma\n%%EOF"
PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16


def run(coro):
    return asyncio.run(coro)


def pinata_with(handler) -> PinataClient:
    return PinataClient("test-jwt", "https://gw.example/ipfs", transport=httpx.MockTransport(handler))


# ── PinataClient ─────────────────────────────────────────────────────────


def test_upload_file_sends_public_multipart_and_returns_cid():
    seen: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["auth"] = request.headers["authorization"]
        seen["body"] = request.read()
        return httpx.Response(200, json={"data": {"id": "1", "cid": "bafkreiabc", "size": 8, "mime_type": "x"}})

    res = run(pinata_with(handler).upload_file(b"VeriCred", "hello.txt", "application/octet-stream"))

    assert seen["url"] == PINATA_UPLOAD_URL
    assert seen["auth"] == "Bearer test-jwt"
    assert b'name="network"\r\n\r\npublic' in seen["body"]
    assert b"VeriCred" in seen["body"]
    assert res.cid == "bafkreiabc"
    assert res.size == 8
    assert res.sha256 == "0x" + hashlib.sha256(b"VeriCred").hexdigest()
    assert res.gateway_url == "https://gw.example/ipfs/bafkreiabc"


def test_upload_json_keeps_utf8_and_adds_json_extension():
    seen: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["body"] = request.read()
        return httpx.Response(200, json={"data": {"cid": "bafkreijson", "size": 10}})

    content = {"name": "Bằng Kỹ sư"}
    res = run(pinata_with(handler).upload_json(content, "metadata-UIT-1"))

    expected = json.dumps(content, ensure_ascii=False, indent=2).encode("utf-8")
    assert expected in seen["body"]
    assert b'filename="metadata-UIT-1.json"' in seen["body"]
    assert b"application/json" in seen["body"]
    assert res.sha256 == "0x" + hashlib.sha256(expected).hexdigest()


@pytest.mark.parametrize(
    ("status", "fragment"),
    [(401, "JWT"), (403, "JWT"), (429, "429"), (500, "HTTP 500")],
)
def test_upload_file_maps_pinata_errors_to_502(status, fragment):
    client = pinata_with(lambda _: httpx.Response(status, json={"error": "x"}))

    with pytest.raises(HTTPException) as err:
        run(client.upload_file(b"x", "x", "application/octet-stream"))

    assert err.value.status_code == 502
    assert fragment in err.value.detail
    assert "test-jwt" not in err.value.detail


def test_upload_file_network_error_and_timeout():
    def broken(_):
        raise httpx.ConnectError("boom")

    def slow(_):
        raise httpx.ReadTimeout("slow")

    with pytest.raises(HTTPException) as err:
        run(pinata_with(broken).upload_file(b"x", "x", "application/octet-stream"))
    assert err.value.status_code == 502

    with pytest.raises(HTTPException) as err:
        run(pinata_with(slow).upload_file(b"x", "x", "application/octet-stream"))
    assert err.value.status_code == 504


def test_upload_file_rejects_response_without_cid():
    client = pinata_with(lambda _: httpx.Response(200, json={"data": {}}))

    with pytest.raises(HTTPException) as err:
        run(client.upload_file(b"x", "x", "application/octet-stream"))

    assert err.value.status_code == 502


# ── Router /api/ipfs/file ────────────────────────────────────────────────


class FakePinata:
    def __init__(self):
        self.calls: list[tuple[bytes, str, str]] = []
        self.uploaders: list[str | None] = []

    async def upload_file(self, data, filename, content_type, uploader=None):
        self.calls.append((data, filename, content_type))
        self.uploaders.append(uploader)
        return UploadResponse(
            cid="bafkreifake",
            size=len(data),
            sha256="0x" + hashlib.sha256(data).hexdigest(),
            gateway_url="http://gw/bafkreifake",
        )


@pytest.fixture
def fake(client, as_issuer):
    fake = FakePinata()
    client.app.dependency_overrides[get_pinata] = lambda: fake
    return fake


@pytest.mark.parametrize(
    ("filename", "data", "content_type"),
    [
        ("bang.pdf", PDF_BYTES, "application/pdf"),
        ("bang.png", PNG_BYTES, "image/png"),
        ("bang.jpg", b"\xff\xd8\xff\xe0" + b"\x00" * 8, "image/jpeg"),
        ("bang-diem.enc", b"\x01\x02ciphertext", "application/octet-stream"),
    ],
)
def test_upload_file_accepts_allowed_types(client, fake, as_issuer, filename, data, content_type):
    res = client.post("/api/ipfs/file", files={"file": (filename, data, content_type)})

    assert res.status_code == 200, res.text
    assert res.json()["sha256"] == "0x" + hashlib.sha256(data).hexdigest()
    assert fake.calls == [(data, filename, content_type)]
    assert fake.uploaders == [as_issuer]


def test_upload_file_uses_form_name(client, fake):
    res = client.post(
        "/api/ipfs/file",
        files={"file": ("x.pdf", PDF_BYTES, "application/pdf")},
        data={"name": "UIT-2026-000123-bang.pdf"},
    )

    assert res.status_code == 200
    assert fake.calls[0][1] == "UIT-2026-000123-bang.pdf"


def test_upload_file_rejects_unsupported_type(client, fake):
    res = client.post("/api/ipfs/file", files={"file": ("a.html", b"<html>", "text/html")})

    assert res.status_code == 415
    assert fake.calls == []


def test_upload_file_rejects_spoofed_content_type(client, fake):
    res = client.post("/api/ipfs/file", files={"file": ("fake.pdf", b"MZ\x90\x00 not a pdf", "application/pdf")})

    assert res.status_code == 415
    assert fake.calls == []


def test_upload_file_rejects_empty_file(client, fake):
    res = client.post("/api/ipfs/file", files={"file": ("empty.pdf", b"", "application/pdf")})

    assert res.status_code == 400


def test_upload_file_rejects_too_large(client, fake, monkeypatch):
    monkeypatch.setattr("app.routers.ipfs.get_settings", lambda: type("S", (), {"max_upload_mb": 1})())
    big = b"%PDF-" + b"0" * (1024 * 1024)

    res = client.post("/api/ipfs/file", files={"file": ("big.pdf", big, "application/pdf")})

    assert res.status_code == 413
    assert fake.calls == []
