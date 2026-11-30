import pytest

from backend.settings import get_settings
from backend.storage import validate_collection
from tests.fixtures.pdfs import pdf_texto


@pytest.mark.parametrize("nombre", ["a/b", "a\\b", "a／b", "..", ".", "", "   ", "x" * 81, "a\x00b", "a\x7fb"])
def test_ingest_rechaza_nombre_invalido(client, nombre, pdf_texto):
    response = client.post("/ingest", data={"collection": nombre},
                           files={"files": ("a.pdf", pdf_texto, "application/pdf")})
    assert response.status_code == 400
    assert response.json()["code"] == "invalid_collection"


def test_nombre_invalido_gana_a_la_clave_que_falta(client, monkeypatch, pdf_texto):
    monkeypatch.setenv("FAKE_LLM", "0")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    get_settings.cache_clear()
    response = client.post("/ingest", data={"collection": ".."},
                           files={"files": ("a.pdf", pdf_texto, "application/pdf")})
    assert response.status_code == 400
    assert response.json()["code"] == "invalid_collection"


def test_validate_collection_normaliza():
    assert validate_collection("  Ｇｕías  ") == "Guías"
    assert validate_collection("😀" * 80) == "😀" * 80


def test_ingest_usa_el_nombre_normalizado(client, pdf_texto):
    response = client.post("/ingest", data={"collection": " Guías "},
                           files={"files": ("a.pdf", pdf_texto, "application/pdf")})
    assert response.status_code == 200
    names = [item["name"] for item in client.get("/collections").json()]
    assert "Guías" in names
    assert " Guías " not in names
