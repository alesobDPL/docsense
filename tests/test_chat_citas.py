import pytest
from fastapi.testclient import TestClient

from backend.core.llm import chat
from backend.errores import MissingApiKeyError
from backend.main import create_app
from backend.schemas import Highlight, Rect
from backend.settings import get_settings
from backend.storage import pdf_path


@pytest.fixture
def chat_with_evidence(monkeypatch, client, retrieve_ok):
    monkeypatch.setattr(
        "backend.routers.chat.retrieve",
        lambda collection, q, embed_fn, k: retrieve_ok(collection, q, k),
    )
    return client


def post_chat(client, question="¿Qué dice?"):
    return client.post("/chat", json={"collection": "c1", "question": question})


def test_chat_devuelve_citations(chat_with_evidence, monkeypatch, retrieve_ok):
    evidence = retrieve_ok("c1", "¿Qué dice?")
    first = evidence[0]["meta"]
    third = evidence[2]["meta"]
    pdf = pdf_path("c1", first["doc_id"])
    pdf.parent.mkdir(parents=True)
    pdf.touch()
    highlight = Highlight(
        page_width=595,
        page_height=842,
        rects=[Rect(x0=72, top=301.5, x1=523.1, bottom=314.2)],
    )

    def complete(messages):
        assert "[n]" in messages[0]["content"]
        expected = "[1] (Doc A, pág 1) A\n[2] (Doc B, pág 5) B\n[3] (Doc A, pág 2) C"
        assert expected in messages[1]["content"]
        return "Cifran [3] y revisan [7] cada trimestre [1]. También registran [3]."

    def select_quote(chunk, sentence):
        assert sentence == "Cifran [1] y revisan cada trimestre [2]."
        return f"Pasaje {chunk}"

    located = []

    def locate_quote(path, page, quote):
        located.append((path, page, quote))
        return highlight if page == 2 else None

    monkeypatch.setattr("backend.routers.chat.llm_chat", complete)
    monkeypatch.setattr("backend.routers.chat.select_quote", select_quote)
    monkeypatch.setattr("backend.routers.chat.locate_quote", locate_quote)

    response = post_chat(chat_with_evidence)
    assert response.status_code == 200
    data = response.json()
    assert data["answer"] == "Cifran [1] y revisan cada trimestre [2]. También registran [1]."
    assert data["citations"] == [
        {
            "n": 1, "doc_id": third["doc_id"], "doc_title": "Doc A", "page": 2,
            "chunk_id": third["chunk_id"], "score": 0.26, "quote": "Pasaje C",
            "highlight": highlight.model_dump(),
        },
        {
            "n": 2, "doc_id": first["doc_id"], "doc_title": "Doc A", "page": 1,
            "chunk_id": first["chunk_id"], "score": 0.36, "quote": "Pasaje A",
            "highlight": None,
        },
    ]
    assert data["chunks_used"][0] == {
        "doc": "Doc A", "doc_id": first["doc_id"], "page": 1,
        "chunk_id": first["chunk_id"], "score": 0.36,
    }
    assert data["metrics"]["citations_missing"] is False
    assert located == [(pdf, 2, "Pasaje C"), (pdf, 1, "Pasaje A")]


def test_reintento_y_citations_missing(chat_with_evidence, monkeypatch):
    calls = []

    def complete(messages):
        calls.append(messages)
        return "Respuesta sin citas."

    monkeypatch.setattr("backend.routers.chat.llm_chat", complete)
    response = post_chat(chat_with_evidence)
    assert response.status_code == 200
    data = response.json()
    assert len(calls) == 2
    assert data["answer"] == "Respuesta sin citas."
    assert data["citations"] == []
    assert data["metrics"]["citations_missing"] is True


def test_reintento_si_solo_hay_marcadores_fuera_del_contexto(chat_with_evidence, monkeypatch):
    monkeypatch.setenv("MAX_CTX_CHARS", "25")
    answers = iter(["Dato [2].", "Dato [1]."])

    def complete(messages):
        assert "[1] (Doc A, pág 1) A" in messages[1]["content"]
        assert "[2] (Doc B, pág 5) B" not in messages[1]["content"]
        return next(answers)

    monkeypatch.setattr("backend.routers.chat.llm_chat", complete)
    response = post_chat(chat_with_evidence)
    assert response.status_code == 200
    data = response.json()
    assert data["answer"] == "Dato [1]."
    assert [citation["n"] for citation in data["citations"]] == [1]
    assert len(data["chunks_used"]) == 1
    assert data["metrics"]["citations_missing"] is False


def test_abstencion_sin_chips(client, monkeypatch, retrieve_bad):
    monkeypatch.setenv("ALLOW_WEAK_FALLBACK", "0")
    get_settings.cache_clear()
    retrievals = []

    def retrieve(collection, q, embed_fn, k):
        retrievals.append(q)
        return retrieve_bad(collection, q, k)

    def complete(messages):
        pytest.fail("Una abstención no debe llamar al modelo.")

    monkeypatch.setattr("backend.routers.chat.retrieve", retrieve)
    monkeypatch.setattr("backend.routers.chat.llm_chat", complete)
    response = post_chat(client)
    assert response.status_code == 200
    data = response.json()
    assert data["abstained"] is True
    assert data["citations"] == []
    assert data["chunks_used"] == []
    assert data["metrics"]["citations_missing"] is False
    assert len(retrievals) == 1


def test_highlight_null_si_no_hay_archivo(chat_with_evidence, monkeypatch):
    def locate_quote(path, page, quote):
        pytest.fail("No se debe intentar ubicar un pasaje sin PDF.")

    monkeypatch.setattr("backend.routers.chat.locate_quote", locate_quote)
    response = post_chat(chat_with_evidence)
    assert response.status_code == 200
    data = response.json()
    assert data["answer"] == "Respuesta de prueba [1]."
    assert data["citations"][0]["highlight"] is None


@pytest.mark.parametrize("doc_id", ["0123456789abcdef", "id-invalido"])
def test_chat_recupera_ids_desde_el_id_de_evidencia(client, monkeypatch, doc_id):
    chunk_id = f"{doc_id}|p0001|c0000|0123456789ab"
    evidence = {"text": "A", "meta": {"doc_title": "Doc A", "page": 1}, "id": chunk_id, "score": 0.9}
    monkeypatch.setattr("backend.routers.chat.retrieve", lambda *args, **kwargs: [evidence])

    if doc_id == "id-invalido":
        def has_file(collection, doc_id):
            pytest.fail("No se debe consultar el archivo de un identificador inválido.")

        monkeypatch.setattr("backend.routers.chat.has_file", has_file)

    def locate_quote(path, page, quote):
        pytest.fail("No se debe intentar ubicar un pasaje sin un PDF válido.")

    monkeypatch.setattr("backend.routers.chat.locate_quote", locate_quote)
    response = post_chat(client)
    assert response.status_code == 200
    data = response.json()
    assert data["citations"][0]["highlight"] is None
    for item in [data["citations"][0], data["chunks_used"][0]]:
        assert item["doc_id"] == doc_id
        assert item["chunk_id"] == chunk_id


def test_chat_sin_clave_503(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("FAKE_LLM", "0")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    get_settings.cache_clear()

    with TestClient(create_app()) as client:
        response = post_chat(client)

    assert response.status_code == 503
    assert response.json() == {"code": "missing_api_key", "message": MissingApiKeyError().message}


@pytest.mark.parametrize("question", ["", "   "])
def test_pregunta_vacia_400(client, question):
    response = post_chat(client, question)
    assert response.status_code == 400
    data = response.json()
    assert set(data) == {"code", "message"}
    assert data["code"] == "empty_question"
    assert data["message"]


def test_chat_fake_sin_evidencia_no_inventa_marcador():
    assert chat([{"role": "user", "content": "¿Qué significa [1]?"}]) == "Respuesta de prueba."
