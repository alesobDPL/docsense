import hashlib
import json
import re
from io import BytesIO

import pytest
from reportlab.pdfgen import canvas

from backend.core import analisis, llm, nombres_temas, vectorstore
from backend.schemas import AnalyticsOut, AnalyticsTopic
from backend.settings import get_settings
from backend.storage import analytics_path


URL = "/collections/c1/analytics"


def _upload(client, name, subject):
    output = BytesIO()
    pdf = canvas.Canvas(output, invariant=True)
    for page in range(1, 13):
        pdf.drawString(72, 720, f"{subject}. Informe de seguimiento, página {page}.")
        pdf.showPage()
    pdf.save()
    response = client.post(
        "/ingest", data={"collection": "c1"}, files={"files": (name, output.getvalue())}
    )
    assert response.status_code == 200, response.json()


@pytest.fixture
def populated_collection(client):
    _upload(client, "a.pdf", "Cifrado, claves y seguridad de datos")
    _upload(client, "b.pdf", "Riego, cultivos y conservación del suelo")


def _get_analysis(client, **kwargs):
    response = client.get(URL, **kwargs)
    assert response.status_code == 200, response.json()
    return response.json()


def _use_real_llm_settings(monkeypatch, tmp_path, *, with_key=False):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("FAKE_LLM", "0")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    if with_key:
        monkeypatch.setenv("OPENAI_API_KEY", "clave-ficticia-de-prueba")
    get_settings.cache_clear()


def _unexpected_call(*args, **kwargs):
    pytest.fail("Se llamó una función inesperada")


def _fallback(topics):
    return analisis.nombres_de_respaldo([topic.terms for topic in topics])


def test_primera_vez_calcula_y_guarda(client, populated_collection, monkeypatch):
    monkeypatch.setattr(llm, "chat", _unexpected_call)
    result = _get_analysis(client)
    _, _, ids, _ = vectorstore.load_with_embeddings("c1")
    suffix = f"k=2-5;muestra=2000;terminos=8;version={analisis.ANALISIS_VERSION}"
    fingerprint_input = "\n".join([*sorted(ids), suffix]).encode("utf-8")
    assert result["status"] == "ok"
    assert result["stats"]["chunks"] == 24
    assert result["fingerprint"] == hashlib.sha1(fingerprint_input).hexdigest()
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z", result["computed_at"])
    assert json.loads(analytics_path("c1").read_text(encoding="utf-8")) == result
    topics = AnalyticsOut.model_validate(result).topics
    assert [topic.label for topic in topics] == _fallback(topics)


def test_segunda_vez_sirve_cache(client, populated_collection, monkeypatch):
    first = _get_analysis(client)
    monkeypatch.setattr(analisis, "calcular_analisis", _unexpected_call)
    assert _get_analysis(client) == first


def test_subir_otro_pdf_recalcula(client, populated_collection):
    first = _get_analysis(client)
    _upload(client, "c.pdf", "Mareas, costas y corrientes marinas")
    updated = _get_analysis(client)
    assert updated["fingerprint"] != first["fingerprint"]
    assert (first["stats"]["docs"], updated["stats"]["docs"]) == (2, 3)
    assert json.loads(analytics_path("c1").read_text(encoding="utf-8")) == updated


def test_refresh_recalcula(client, populated_collection, monkeypatch):
    first = _get_analysis(client)
    calculate = analisis.calcular_analisis
    calls = []

    def tracked_calculation(fragments):
        calls.append(fragments.ids)
        return calculate(fragments)

    monkeypatch.setattr(analisis, "calcular_analisis", tracked_calculation)
    refreshed = _get_analysis(client, params={"refresh": 1})
    assert len(calls) == 1
    assert refreshed["fingerprint"] == first["fingerprint"]


def test_sin_clave_con_cache(client, populated_collection, monkeypatch, tmp_path):
    first = _get_analysis(client)
    texts, metas, ids, embeddings = vectorstore.load_with_embeddings("c1")
    monkeypatch.setattr(
        vectorstore, "load_with_embeddings",
        lambda collection: (texts[::-1], metas[::-1], ids[::-1], embeddings[::-1]),
    )
    _use_real_llm_settings(monkeypatch, tmp_path)
    monkeypatch.setattr(analisis, "calcular_analisis", _unexpected_call)
    assert _get_analysis(client) == first


def test_sin_clave_sin_cache_da_503(client, populated_collection, monkeypatch, tmp_path):
    _use_real_llm_settings(monkeypatch, tmp_path)
    response = client.get(URL)
    assert response.status_code == 503
    assert response.json()["code"] == "missing_api_key"
    assert not analytics_path("c1").exists()


def test_insuficiente_sin_clave(client, monkeypatch, tmp_path):
    _upload(client, "a.pdf", "Cifrado y seguridad de datos")
    _use_real_llm_settings(monkeypatch, tmp_path)
    result = _get_analysis(client)
    assert result["status"] == "insufficient"
    assert result["reason"] == "min_docs"
    assert result["stats"]["docs"] == 1
    assert not analytics_path("c1").exists()


def test_nombres_del_modelo(client, populated_collection, monkeypatch, tmp_path):
    _use_real_llm_settings(monkeypatch, tmp_path, with_key=True)
    calls = []

    def chat(messages, **kwargs):
        calls.append(messages)
        return json.dumps({"temas": [
            {"id": 0, "nombre": " Seguridad de datos "},
            {"id": 1, "nombre": "uno dos tres cuatro cinco"},
            {"id": 1, "nombre": "  "},
            {"id": 999, "nombre": "Tema desconocido"},
        ]})

    monkeypatch.setattr(llm, "chat", chat)
    result = AnalyticsOut.model_validate(_get_analysis(client))
    assert len(calls) == 1
    assert result.topics[0].label == "Seguridad de datos"
    assert result.topics[1].id == 1
    assert [topic.label for topic in result.topics[1:]] == _fallback(result.topics)[1:]


def test_nombres_pide_respuesta_json(monkeypatch, tmp_path):
    _use_real_llm_settings(monkeypatch, tmp_path, with_key=True)
    calls = []

    def chat(messages, **kwargs):
        calls.append(kwargs)
        return '{"temas": []}'

    monkeypatch.setattr(llm, "chat", chat)
    nombres_temas.nombrar_temas([], {})
    assert calls == [{"response_format": {"type": "json_object"}}]


@pytest.mark.parametrize("label", ["json", ""])
def test_nombres_acepta_json_entre_cercas(monkeypatch, tmp_path, label):
    _use_real_llm_settings(monkeypatch, tmp_path, with_key=True)
    topic = AnalyticsTopic(id=0, label="Respaldo", color_slot=0, size=1, terms=[])
    payload = json.dumps({"temas": [{"id": 0, "nombre": "Seguridad de datos"}]})

    def chat(messages, **kwargs):
        return f"  ```{label}\n{payload}\n```  "

    monkeypatch.setattr(llm, "chat", chat)
    assert nombres_temas.nombrar_temas([topic], {}) == {0: "Seguridad de datos"}


@pytest.mark.parametrize("raises", [False, True])
def test_nombres_json_invalido_o_excepcion(
    client, populated_collection, monkeypatch, tmp_path, raises
):
    _use_real_llm_settings(monkeypatch, tmp_path, with_key=True)

    def chat(messages, **kwargs):
        if raises:
            raise RuntimeError("Fallo simulado")
        return "no es json"

    monkeypatch.setattr(llm, "chat", chat)
    result = AnalyticsOut.model_validate(_get_analysis(client))
    assert result.status == "ok"
    assert result.topics
    assert [topic.label for topic in result.topics] == _fallback(result.topics)
