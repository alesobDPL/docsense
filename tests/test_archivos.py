import re

import pytest

from backend.core.vectorstore import load_collection, upsert_chunks
from backend.routers import collections as collection_routes
from backend.routers.debug import APP_VERSION
from backend.settings import get_settings
from backend.storage import collection_dir, pdf_path
from tests.fixtures.pdfs import pdf_10mb, pdf_texto


@pytest.mark.parametrize("fixture_name", ["pdf_texto", "pdf_10mb"])
def test_ingest_guarda_y_sirve_el_pdf(client, request, fixture_name):
    data = request.getfixturevalue(fixture_name)
    if fixture_name == "pdf_10mb":
        assert len(data) >= 10 * 1024 * 1024

    uploaded = client.post("/ingest", data={"collection": "c1"}, files={"files": ("a.pdf", data)})
    assert uploaded.status_code == 200
    body = uploaded.json()
    doc_id, = body["doc_ids"]
    assert body["ok"] and body["docs"] == ["a"]
    assert re.fullmatch(r"[0-9a-f]{16}", doc_id)
    assert pdf_path("c1", doc_id).read_bytes() == data

    served = client.get(f"/collections/c1/docs/{doc_id}/file")
    assert served.status_code == 200
    assert served.headers["content-type"] == "application/pdf"
    assert served.content == data
    assert client.get("/collections/c1/docs").json() == [{
        "doc_id": doc_id,
        "doc_title": "a",
        "pages": 2 if fixture_name == "pdf_texto" else 1,
        "chunks": body["chunks"],
        "has_file": True,
    }]


@pytest.mark.parametrize("doc_id", ["..%2F..%2Fetc", "ABCDEF0123456789", "123"])
def test_file_doc_id_invalido(client, doc_id):
    response = client.get(f"/collections/c1/docs/{doc_id}/file")
    assert response.status_code == 400
    assert set(response.json()) == {"code", "message"}
    assert response.json()["code"] == "invalid_doc_id"


def test_coleccion_con_barras_guarda_pdf_en_carpeta_derivada(client, pdf_texto, tmp_path):
    collection = "../../x"
    response = client.post(
        "/ingest", data={"collection": collection}, files={"files": ("a.pdf", pdf_texto)}
    )
    assert response.status_code == 200
    doc_id, = response.json()["doc_ids"]
    saved = pdf_path(collection, doc_id)
    assert saved.parent.parent == tmp_path / "files"
    assert list(tmp_path.rglob("*.pdf")) == [saved]
    assert client.get("/collections").json()[0]["name"] == collection


def test_resubir_mismo_pdf_es_idempotente(client, pdf_texto):
    upload = {"files": ("a.pdf", pdf_texto)}
    first = client.post("/ingest", data={"collection": "c1"}, files=upload)
    assert first.status_code == 200
    body = first.json()
    doc_id, = body["doc_ids"]
    path = pdf_path("c1", doc_id)
    path.write_bytes(b"archivo anterior")

    second = client.post("/ingest", data={"collection": "c1"}, files=upload)
    assert second.status_code == 200 and second.json() == body
    assert path.read_bytes() == pdf_texto
    assert list(path.parent.iterdir()) == [path]
    docs = client.get("/collections/c1/docs").json()
    assert len(docs) == 1 and docs[0]["chunks"] == body["chunks"]
    assert client.get("/collections").json() == [{"name": "c1", "docs": 1, "chunks": body["chunks"]}]
    assert len(load_collection("c1")[2]) == body["chunks"]


def test_delete_borra_vectores_y_carpeta(client, pdf_texto):
    uploaded = client.post("/ingest", data={"collection": "c1"}, files={"files": ("a.pdf", pdf_texto)})
    assert uploaded.status_code == 200
    assert collection_dir("c1").is_dir()

    response = client.delete("/collections/c1")
    assert response.status_code == 200 and response.json() == {"ok": True, "cleared": "c1"}
    assert not collection_dir("c1").exists()
    assert client.get("/collections/c1/docs").json() == []
    assert client.get("/collections").json() == []
    assert load_collection("c1") == ([], [], [])


def test_error_de_borrado_tiene_cuerpo_estructurado(client, monkeypatch):
    def fail_clear(collection):
        raise OSError("fallo de prueba")

    monkeypatch.setattr(collection_routes, "clear_collection", fail_clear)
    response = client.delete("/collections/c1")
    assert response.status_code == 500
    assert set(response.json()) == {"code", "message"}


def test_documentos_antiguos_sin_archivo(client):
    doc_id = "0123456789abcdef"
    upsert_chunks(
        "c1",
        ["primero", "segundo", "tercero"],
        [{"doc_title": "viejo.pdf", "page": 2, "doc_id": doc_id},
         {"doc_title": "viejo.pdf", "page": 4},
         {"doc_title": "antes.pdf", "page": 1}],
        ["otro|0", f"{doc_id}|1", "id-antiguo|2"],
        embed_fn=lambda texts: [[1.0, 0.0] for _ in texts],
    )
    docs = client.get("/collections/c1/docs").json()
    assert {doc["doc_id"]: doc for doc in docs} == {
        doc_id: {"doc_id": doc_id, "doc_title": "viejo.pdf", "pages": 4, "chunks": 2, "has_file": False},
        "id-antiguo": {"doc_id": "id-antiguo", "doc_title": "antes.pdf", "pages": 1, "chunks": 1, "has_file": False},
    }
    missing = client.get(f"/collections/c1/docs/{doc_id}/file")
    assert missing.status_code == 404
    assert set(missing.json()) == {"code", "message"}
    assert missing.json()["code"] == "file_not_found"


def test_config(client, monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "0")
    get_settings.cache_clear()
    response = client.get("/config")
    assert response.status_code == 200
    assert response.json() == {
        "demo": False, "model": "gpt-4o-mini", "max_files": 5, "version": APP_VERSION,
    }
