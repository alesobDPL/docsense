from hashlib import sha1

import pytest
from fastapi.testclient import TestClient

from backend.core import vstore_chroma, vstore_mini
from backend.errores import MissingApiKeyError
from backend.main import create_app
from backend.routers import ingest
from backend.settings import get_settings
from tests.fixtures.pdfs import pdf_sin_texto, pdf_texto


def test_valida_todos_los_pdf_antes_de_indexar(client, pdf_texto, pdf_sin_texto, tmp_path):
    response = client.post(
        "/ingest", data={"collection": "c1"},
        files=[("files", ("a.pdf", pdf_texto)), ("files", ("scan.pdf", pdf_sin_texto))],
    )
    assert response.status_code == 400
    assert set(response.json()) == {"code", "message"}
    assert response.json()["code"] == "no_text"
    assert client.get("/collections/c1/docs").json() == []
    assert client.get("/collections").json() == []
    assert not list((tmp_path / "files").rglob("*.pdf"))


@pytest.mark.parametrize(
    ("filename", "data", "code"),
    [("a.txt", b"%PDF", "not_pdf"), ("a.pdf", b"hola", "not_pdf"),
     ("a.pdf", b"%PDF-1.5\n", "not_pdf"), ("a.pdf", b"", "empty_file")],
)
def test_errores_de_archivo(client, filename, data, code):
    response = client.post("/ingest", data={"collection": "c1"}, files={"files": (filename, data)})
    assert response.status_code == 400
    assert set(response.json()) == {"code", "message"}
    assert response.json()["code"] == code


def test_rechaza_seis_archivos(client, pdf_texto):
    files = [("files", (f"{i}.pdf", pdf_texto)) for i in range(6)]
    response = client.post("/ingest", data={"collection": "c1"}, files=files)
    assert response.status_code == 400
    assert set(response.json()) == {"code", "message"}
    assert response.json()["code"] == "too_many_files"
    assert client.get("/collections").json() == []


@pytest.mark.parametrize("form", [{}, {"collection": "c1"}, {"collection": "c1", "files": "texto"}])
def test_formulario_incompleto_o_invalido_devuelve_error_estructurado(client, form):
    response = client.post("/ingest", data=form)
    assert 400 <= response.status_code < 500
    assert set(response.json()) == {"code", "message"}


def test_doc_ids_corresponden_a_los_titulos_y_no_se_duplican(client, pdf_texto):
    other = pdf_texto + b"\n% copia distinta\n"
    response = client.post(
        "/ingest", data={"collection": "c1"},
        files=[("files", ("z.PDF", pdf_texto)), ("files", ("a.pdf", other)),
               ("files", ("z.PDF", pdf_texto))],
    )
    assert response.status_code == 200
    body = response.json()
    assert len(body["docs"]) == len(body["doc_ids"]) == 2
    assert dict(zip(body["docs"], body["doc_ids"])) == {
        "z": sha1(pdf_texto).hexdigest()[:16],
        "a": sha1(other).hexdigest()[:16],
    }
    assert body["chunks"] == 4


def test_no_guarda_pdf_si_falla_upsert(client, pdf_texto, tmp_path, monkeypatch):
    def fail_upsert(*args, **kwargs):
        raise RuntimeError("fallo de prueba")

    monkeypatch.setattr(ingest, "upsert_chunks", fail_upsert)
    response = client.post("/ingest", data={"collection": "c1"}, files={"files": ("a.pdf", pdf_texto)})
    assert response.status_code == 500
    assert set(response.json()) == {"code", "message"}
    assert not list((tmp_path / "files").rglob("*.pdf"))


def test_ingest_sin_clave_503(monkeypatch, tmp_path, pdf_texto):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setenv("FAKE_LLM", "0")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    get_settings.cache_clear()

    with TestClient(create_app()) as client:
        assert client.get("/healthz").status_code == 200
        response = client.post("/ingest", data={"collection": "c1"}, files={"files": ("a.pdf", pdf_texto)})

    assert response.status_code == 503
    assert response.json() == {"code": "missing_api_key", "message": MissingApiKeyError().message}


@pytest.mark.parametrize("store", [vstore_chroma, vstore_mini], ids=["chroma", "mini"])
def test_almacen_aislado_por_data_dir(store, monkeypatch, tmp_path):
    def embed(texts):
        return [[1.0, 0.0] for _ in texts]

    first = tmp_path / "primero"
    monkeypatch.setenv("DATA_DIR", str(first))
    get_settings.cache_clear()
    store.upsert_chunks("c1", ["uno"], [{"page": 1}], ["id1"], embed)
    store.upsert_chunks("c1", ["dos"], [{"page": 1}], ["id1"], embed)
    assert store.load_collection("c1")[0] == ["dos"]
    assert store.list_collections() == ["c1"]
    assert (first / ("chroma" if store is vstore_chroma else "mini_store")).is_dir()

    monkeypatch.setenv("DATA_DIR", str(tmp_path / "segundo"))
    get_settings.cache_clear()
    assert store.load_collection("c1") == ([], [], [])
    assert store.list_collections() == []
