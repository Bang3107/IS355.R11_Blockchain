from app.services.chain import ChainUnavailableError


def test_health_returns_config_even_without_node(client):
    res = client.get("/api/health")

    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert isinstance(body["chainId"], int)
    assert isinstance(body["rpcConnected"], bool)


def test_chain_endpoints_return_503_when_rpc_unavailable(client, monkeypatch):
    def broken(*_args, **_kwargs):
        raise ChainUnavailableError("RPC không phản hồi")

    monkeypatch.setattr("app.services.chain.verify_credential", broken)
    res = client.get("/api/credentials/UIT-2026-HTTT-000001/verify")

    assert res.status_code == 503
    assert "RPC" in res.json()["detail"]


def test_invalid_holder_address_is_rejected(client):
    res = client.get("/api/holders/not-an-address/credentials")

    assert res.status_code == 400
