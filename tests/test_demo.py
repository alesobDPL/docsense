import json
import logging
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from starlette.requests import Request

from backend.core import llm, vectorstore
from backend.errores import LlmDisabledError
from backend.main import create_app
from backend.settings import get_settings
from backend.storage import save_pdf
from tests.fixtures.pdfs import pdf_texto


FIXTURE_DIR = Path(__file__).resolve().parent / "fixtures" / "demo_min"


def unexpected_call(*args, **kwargs):
    pytest.fail("Se ejecutó una operación deshabilitada en la demo.")


@pytest.fixture(autouse=True)
def demo_environment(tmp_path, monkeypatch):
    monkeypatch.setattr("openai.OpenAI", unexpected_call)
    monkeypatch.setattr(llm, "OpenAI", unexpected_call)
    monkeypatch.setenv("DEMO_MODE", "1")
    monkeypatch.setenv("DEMO_DIR", str(FIXTURE_DIR))
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def demo_client(demo_environment):
    with TestClient(create_app()) as client:
        yield client


def test_demo_chat(demo_client, monkeypatch):
    monkeypatch.setattr("backend.routers.chat.require_api_key", unexpected_call)
    monkeypatch.setattr("backend.routers.chat.orch.run_chat", unexpected_call)
    assert demo_client.get("/config").json()["demo"] is True
    payload = {"question": "Otra pregunta", "collection": "otra"}
    saved = json.loads((FIXTURE_DIR / "chat/s1.json").read_text(encoding="utf-8"))
    response = demo_client.post("/chat", json={**payload, "suggestion_id": "s1"})
    assert response.status_code == 200
    assert response.json() == saved["response"]
    assert response.json()["citations"][0]["n"] == 1
    assert response.json()["citations"][0]["highlight"]["rects"]

    for extra in ({}, {"suggestion_id": "desconocida"}):
        response = demo_client.post("/chat", json={**payload, **extra})
        assert response.status_code == 200
        assert response.json() == {
            "answer": "", "intent": "demo_free_question", "abstained": True,
            "citations": [], "chunks_used": [], "metrics": {},
        }
    empty = demo_client.post("/chat", json={**payload, "question": " ", "suggestion_id": "s1"})
    assert empty.status_code == 400
    assert empty.json()["code"] == "empty_question"


def test_llm_disabled_with_fake_llm():
    assert get_settings().fake_llm
    with pytest.raises(LlmDisabledError):
        llm.chat([{"role": "user", "content": "x"}])
    with pytest.raises(LlmDisabledError):
        llm.embed(["x"])


def test_demo_read_only(demo_client, pdf_texto, monkeypatch, tmp_path):
    before = vectorstore.load_collection("demo")
    files = tmp_path / "files"
    existing = save_pdf("demo", "aaaaaaaaaaaaaaaa", pdf_texto)
    monkeypatch.setattr(Request, "form", unexpected_call)
    upload = demo_client.post("/ingest", data={"collection": "demo"},
                              files={"files": ("ficha.pdf", pdf_texto, "application/pdf")})
    for response in (upload, demo_client.delete("/collections/demo")):
        assert response.status_code == 403
        assert response.json()["code"] == "demo_read_only"
        assert response.json()["message"]
    assert vectorstore.load_collection("demo") == before
    assert list(files.rglob("*.pdf")) == [existing]
    assert existing.read_bytes() == pdf_texto


def test_demo_documents_and_file(demo_client):
    vectorstore.upsert_chunks("otra", ["Otro texto"], [{"page": 1}], ["otro"], lambda _: [[1, 0]])
    assert demo_client.get("/collections").json() == [{"name": "demo", "docs": 1, "chunks": 2}]
    docs = json.loads((FIXTURE_DIR / "collection.json").read_text(encoding="utf-8"))["docs"]
    assert demo_client.get("/collections/demo/docs").json() == docs
    assert demo_client.get("/collections/otra/docs").json() == []
    doc_id = docs[0]["doc_id"]
    response = demo_client.get(f"/collections/demo/docs/{doc_id}/file")
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.content == (FIXTURE_DIR / "files" / f"{doc_id}.pdf").read_bytes()
    invalid = demo_client.get("/collections/demo/docs/invalido/file")
    assert invalid.status_code == 400
    assert invalid.json()["code"] == "invalid_doc_id"
    assert demo_client.get(f"/collections/otra/docs/{doc_id}/file").status_code == 404


def test_demo_missing_pdf(tmp_path, monkeypatch):
    (tmp_path / "collection.json").write_bytes((FIXTURE_DIR / "collection.json").read_bytes())
    monkeypatch.setenv("DEMO_DIR", str(tmp_path))
    with TestClient(create_app()) as client:
        doc, = client.get("/collections/demo/docs").json()
        assert doc["has_file"] is False
        response = client.get(f"/collections/demo/docs/{doc['doc_id']}/file")
        assert response.status_code == 404
        assert response.json()["code"] == "file_not_found"


def test_load_demo_uses_saved_embeddings(monkeypatch):
    from backend import demo

    monkeypatch.setattr(llm, "embed", unexpected_call)
    demo.load_demo(FIXTURE_DIR)
    doc, = vectorstore.collection_docs("demo")
    assert (doc["doc_title"], doc["chunks"]) == ("Ficha", 2)
    chunks = json.loads((FIXTURE_DIR / "collection.json").read_text(encoding="utf-8"))["chunks"]
    for chunk in chunks:
        hits = vectorstore.query("demo", ["x"], lambda _: [chunk["embedding"]], k=1)
        assert hits["ids"] == [[chunk["id"]]]


@pytest.mark.parametrize("directory_exists", [False, True])
def test_missing_demo_clears_previous_state(tmp_path, monkeypatch, caplog, directory_exists):
    with TestClient(create_app()) as populated:
        assert populated.get("/collections").json()
    directory = tmp_path / "vacia"
    if directory_exists:
        directory.mkdir()
    monkeypatch.setenv("DEMO_DIR", str(directory))
    with caplog.at_level(logging.WARNING), TestClient(create_app()) as empty:
        assert empty.get("/collections").json() == []
        assert empty.get("/collections/demo/docs").json() == []
        chat = empty.post("/chat", json={"collection": "demo", "question": "x", "suggestion_id": "s1"})
        assert chat.json()["abstained"]
    warnings = [r.getMessage() for r in caplog.records if r.levelno == logging.WARNING]
    assert any("demo" in message.lower() for message in warnings)
    assert all(str(tmp_path) not in message for message in warnings)


def test_legacy_llm_routes_return_read_only(demo_client):
    payload = {"collection": "demo", "question": "x", "doc_a": "Ficha", "doc_b": "Ficha"}
    for path in ("/debug/retrieval", "/compare", "/compare/global", "/classify", "/summary"):
        response = demo_client.post(path, json=payload)
        assert response.status_code == 403, path
        assert response.json()["code"] == "demo_read_only"
        assert response.json()["message"]


def test_demo_sirve_analytics_y_ignora_refresh(demo_client, monkeypatch):
    monkeypatch.setattr("backend.routers.analytics.obtener_analisis", unexpected_call)
    expected = json.loads((FIXTURE_DIR / "analytics.json").read_text(encoding="utf-8"))
    for query in ("", "?refresh=1"):
        response = demo_client.get(f"/collections/demo/analytics{query}")
        assert response.status_code == 200
        assert response.json() == expected


def test_demo_otra_coleccion_es_insuficiente(demo_client):
    response = demo_client.get("/collections/otra/analytics")
    assert response.status_code == 200
    result = response.json()
    assert result["status"] == "insufficient"
    assert result["reason"] == "min_docs"
    assert result["stats"] == {"docs": 0, "pages": 0, "chunks": 0, "words": 0}


def test_demo_sin_archivo_usa_cifras_de_la_coleccion(tmp_path, monkeypatch):
    manifest = (FIXTURE_DIR / "collection.json").read_bytes()
    (tmp_path / "collection.json").write_bytes(manifest)
    monkeypatch.setenv("DEMO_DIR", str(tmp_path))
    with TestClient(create_app()) as client:
        response = client.get("/collections/demo/analytics")
    assert response.status_code == 200
    result = response.json()
    assert result["status"] == "insufficient"
    assert result["reason"] == "min_docs"
    collection = json.loads(manifest)
    assert result["stats"] == {
        "docs": len(collection["docs"]),
        "pages": sum(doc["pages"] for doc in collection["docs"]),
        "chunks": len(collection["chunks"]),
        "words": sum(len(chunk["text"].split()) for chunk in collection["chunks"]),
    }
