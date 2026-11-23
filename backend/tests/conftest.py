import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.upload_auth import require_issuer

# Ví Hardhat #1 (khóa công khai của Hardhat, chỉ dùng cho test)
TEST_ISSUER = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def as_issuer(client):
    """Bỏ qua bước ký ví: coi request đến từ một đơn vị phát hành (test RBAC thật ở test_upload_auth.py)."""
    client.app.dependency_overrides[require_issuer] = lambda: TEST_ISSUER
    return TEST_ISSUER
