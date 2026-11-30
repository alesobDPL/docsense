import pytest

from backend.routers import debug
from backend.settings import get_settings


def test_preflight_sin_credenciales(client):
    response = client.options("/chat", headers={
        "Origin": get_settings().cors_origins[0],
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "Content-Type",
    })
    assert response.status_code == 200
    assert "access-control-allow-credentials" not in response.headers
    assert set(response.headers["access-control-allow-methods"].split(", ")) == {"GET", "POST", "DELETE"}


@pytest.mark.parametrize("fields", [
    {"collection": ""}, {"question": " "}, {"question": None},
    {"k": 0}, {"k": 21}, {"k": "x"}, {"k": "2"}, {"k": True}, {"k": 1.5},
])
def test_debug_valida_entrada(client, fields):
    response = client.post("/debug/retrieval", json={"collection": "Guías", "question": "¿Qué?", **fields})
    assert response.status_code == 400
    assert response.json()["code"] == "invalid_request"
    assert response.json()["message"]


def test_debug_en_demo_es_403(client, monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "1")
    get_settings.cache_clear()
    response = client.post("/debug/retrieval", json={})
    assert response.status_code == 403
    assert response.json()["code"] == "demo_read_only"


def test_debug_k_por_defecto_es_8(client, monkeypatch):
    calls = []

    def retrieve(collection, question, embed_fn, k):
        calls.append((collection, question, k))
        return []

    monkeypatch.setattr(debug, "retrieve", retrieve)
    response = client.post("/debug/retrieval", json={"collection": " Guías ", "question": " ¿Qué? "})
    assert response.status_code == 200
    assert response.json() == {"hits": []}
    assert calls == [("Guías", "¿Qué?", 8)]
