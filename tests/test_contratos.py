import pytest
from fastapi.testclient import TestClient

from backend.core.llm import chat, embed
from backend.errores import ApiError, MissingApiKeyError
from backend.main import create_app
from backend.schemas import Citation
from backend.settings import get_settings


def test_debug_retrieval_definido_una_vez():
    routes = [
        route for route in create_app().routes
        if getattr(route, "path", "") == "/debug/retrieval"
    ]
    assert len(routes) == 1


@pytest.mark.parametrize("error", [ApiError(409, "conflict", "Conflicto."), MissingApiKeyError()])
def test_api_error_usa_cuerpo_comun(error):
    app = create_app()

    @app.get("/_boom")
    def boom():
        raise error

    with TestClient(app) as client:
        response = client.get("/_boom")

    assert response.status_code == error.status
    assert response.json() == {"code": error.code, "message": error.message}


def test_citation_highlight_admite_null():
    citation = Citation(
        n=1,
        doc_id="0123456789abcdef",
        doc_title="A",
        page=1,
        chunk_id="x",
        score=0.5,
        quote="q",
        highlight=None,
    )
    assert citation.model_dump()["highlight"] is None


def test_cors_no_es_abierto(client):
    response = client.options(
        "/healthz",
        headers={"Origin": "http://evil.test", "Access-Control-Request-Method": "GET"},
    )
    assert "access-control-allow-origin" not in response.headers


def test_sin_clave_arranca_y_chat_devuelve_503(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("FAKE_LLM", "0")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    get_settings.cache_clear()

    with TestClient(create_app()) as client:
        assert client.get("/healthz").status_code == 200
        response = client.post("/chat", json={"question": "Hola", "collection": "pruebas"})

    assert response.status_code == 503
    assert response.json() == {"code": "missing_api_key", "message": MissingApiKeyError().message}
    with pytest.raises(MissingApiKeyError):
        embed(["Hola"])
    with pytest.raises(MissingApiKeyError):
        chat([{"role": "user", "content": "Hola"}])
