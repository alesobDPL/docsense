from hashlib import sha1

import numpy as np
import pytest

from backend.core import vectorstore, vstore_chroma, vstore_mini
from backend.core.analisis import (
    Fragmentos,
    calcular_analisis,
    estadisticas,
    motivo_insuficiente,
    nombre_de_respaldo,
    nombres_de_respaldo,
)
from backend.schemas import AnalyticsOut, AnalyticsStats, AnalyticsTerm
from backend.settings import get_settings


def make_fragments(embeddings, texts, doc_numbers):
    ids = []
    metas = []
    for index, (text, doc_number) in enumerate(zip(texts, doc_numbers)):
        doc_id = f"{doc_number:040x}"
        page = index // 3 % (doc_number + 1) + 1
        digest = sha1(text.encode("utf-8")).hexdigest()[:12]
        ids.append(f"{doc_id}|p{page:04d}|c{index:04d}|{digest}")
        metas.append({
            "doc_id": doc_id,
            "doc_title": f"Documento {2 - doc_number // 2}",
            "page": page,
            "chunk_index": index,
        })
    return Fragmentos(ids, texts, metas, embeddings)


@pytest.fixture
def fragmentos_sinteticos():
    groups = np.repeat([0, 1, 2], [14, 10, 6])
    embeddings = np.eye(8)[groups]
    embeddings += np.random.default_rng(0).normal(0, 0.01, embeddings.shape)
    vocabulary = ["cifrado claves acceso", "ruta camión entrega", "ingresos margen ventas"]
    return make_fragments(embeddings, [vocabulary[g] for g in groups], np.arange(30) % 3)


@pytest.fixture
def fragmentos_grandes():
    embeddings = np.random.default_rng(0).normal(size=(2100, 8))
    return make_fragments(embeddings, ["texto de prueba"] * 2100, np.arange(2100) % 2)


@pytest.fixture
def fragmentos_identicos():
    return make_fragments(np.ones((20, 8)), ["cifrado claves acceso"] * 20, np.arange(20) % 2)


def test_tres_grupos_dan_tres_temas_ordenados(fragmentos_sinteticos):
    r = calcular_analisis(fragmentos_sinteticos)
    assert [t.size for t in r.topics] == [14, 10, 6]
    assert [t.color_slot for t in r.topics] == [0, 1, 2]
    assert {"cifrado", "claves"} <= {x.term for x in r.topics[0].terms[:3]}
    assert all(len(t.terms) <= 8 for t in r.topics)
    assert r.status == "ok"
    assert r.reason is r.fingerprint is r.computed_at is None


@pytest.mark.parametrize("stride", [1, 2])
def test_omite_terminos_comunes(fragmentos_sinteticos, stride):
    f = fragmentos_sinteticos
    footer = "documento ficticio demostración"
    f.textos[::stride] = [f"{text} {footer}" for text in f.textos[::stride]]
    result = calcular_analisis(f)
    assert set(footer.split()).isdisjoint(
        term.term for topic in result.topics for term in topic.terms
    )
    assert {"cifrado", "claves"} <= {term.term for term in result.topics[0].terms[:3]}


def test_tema_dominante_conserva_sus_terminos():
    texts = ["cifrado claves acceso"] * 16 + ["ruta camión entrega"] * 8
    embeddings = np.eye(2)[np.repeat([0, 1], [16, 8])]
    result = calcular_analisis(make_fragments(embeddings, texts, np.arange(24) % 2))
    assert [topic.size for topic in result.topics] == [16, 8]
    assert {"cifrado", "claves"} <= {term.term for term in result.topics[0].terms[:3]}


def test_textos_identicos_en_varios_temas(fragmentos_sinteticos):
    f = fragmentos_sinteticos
    f.textos[:] = ["cifrado claves acceso"] * len(f.textos)
    result = calcular_analisis(f)
    assert len(result.topics) == 3
    assert all(topic.terms for topic in result.topics)
    assert len({topic.label.casefold() for topic in result.topics}) == 3


def test_determinista(fragmentos_sinteticos):
    f = fragmentos_sinteticos
    reversed_f = Fragmentos(f.ids[::-1], f.textos[::-1], f.metas[::-1], f.embeddings[::-1])
    assert calcular_analisis(f) == calcular_analisis(f) == calcular_analisis(reversed_f)


def test_orden_y_redondeo(fragmentos_sinteticos):
    r = calcular_analisis(fragmentos_sinteticos)
    assert r.similarity.doc_ids == [d.doc_id for d in r.docs]
    doc_keys = [(d.doc_title, d.doc_id) for d in r.docs]
    assert doc_keys == sorted(doc_keys)
    m = r.similarity.matrix
    assert all(m[i][i] == 1.0 for i in range(len(m))) and m[0][1] == m[1][0]
    assert [p.chunk_id for p in r.points] == sorted(fragmentos_sinteticos.ids)
    assert all(round(p.x, 4) == p.x and round(p.y, 4) == p.y for p in r.points)
    for d in r.docs:
        assert abs(sum(s.share for s in d.topic_mix) - 1) < 1e-3
        assert all(s.share > 0 for s in d.topic_mix)


def test_muestra_de_2000(fragmentos_grandes):
    assert len(calcular_analisis(fragmentos_grandes).points) == 2000


def test_fragmentos_identicos_no_fallan(fragmentos_identicos):
    r = calcular_analisis(fragmentos_identicos)
    assert len(r.topics) == 1 and r.topics[0].size == 20


def test_estadisticas(fragmentos_sinteticos):
    assert estadisticas(fragmentos_sinteticos) == AnalyticsStats(
        docs=3, pages=6, chunks=30, words=90
    )


def test_insuficiente():
    assert motivo_insuficiente(AnalyticsStats(docs=1, pages=9, chunks=40, words=1)) == "min_docs"
    assert motivo_insuficiente(AnalyticsStats(docs=3, pages=3, chunks=19, words=1)) == "min_chunks"
    f = Fragmentos([], [], [], np.empty((0, 8)))
    assert calcular_analisis(f) == AnalyticsOut.insufficient("min_docs", estadisticas(f))


def test_nombre_de_respaldo():
    terms = [AnalyticsTerm(term="cifrado", weight=.3), AnalyticsTerm(term="claves", weight=.2)]
    assert nombre_de_respaldo(terms) == "Cifrado y claves"
    assert nombre_de_respaldo(terms[:1]) == "Cifrado"
    assert nombre_de_respaldo([]) == ""


def test_nombres_de_respaldo():
    words_by_topic = [
        ["cifrado", "claves", "acceso"],
        ["CIFRADO", "CLAVES", "acceso"],
        ["cifrado", "claves"],
        ["CIFRADO", "claves"],
        ["cifrado", "CLAVES"],
        [],
    ]
    terms = [[AnalyticsTerm(term=word, weight=.3) for word in words] for words in words_by_topic]
    names = nombres_de_respaldo(terms)
    assert names == [
        "Cifrado y claves", "CIFRADO y acceso", "Cifrado", "Claves", "Tema 5", "Tema 6",
    ]
    assert len({name.casefold() for name in names}) == len(names)


@pytest.mark.parametrize("backend", [vstore_chroma, vstore_mini], ids=["chroma", "mini"])
def test_load_with_embeddings(backend, tmp_path, monkeypatch):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    get_settings.cache_clear()
    collection = "prueba-embeddings"
    assert backend.load_with_embeddings(collection) == ([], [], [], [])
    texts = ["uno", "dos", "tres"]
    metas = [{"page": i} for i in range(1, 4)]
    ids = ["id3", "id1", "id2"]
    embeddings = [[1., 0.], [0., 1.], [1., 1.]]
    backend.upsert_chunks(collection, texts, metas, ids, lambda _: embeddings)
    loaded = backend.load_with_embeddings(collection)
    assert loaded[:3] == backend.load_collection(collection)
    assert dict(zip(loaded[2], loaded[3])) == dict(zip(ids, embeddings))
    assert isinstance(loaded[3], list)
    assert all(isinstance(row, list) and all(type(v) is float for v in row) for row in loaded[3])


def test_classify_conserva_claves_y_rango(client):
    texts = ["cifrado claves", "acceso seguro", "ruta camión", "entrega rápida"]
    collection = "prueba-classify"
    f = make_fragments(np.eye(4), texts, [0, 0, 2, 2])
    vectorstore.upsert_chunks(collection, f.textos, f.metas, f.ids, lambda _: f.embeddings.tolist())
    response = client.post("/classify", json={"collection": collection})
    assert response.status_code == 200
    result = response.json()
    assert set(result) == {
        "k", "n_docs", "n_chunks_used", "auto_k_scores", "topics",
        "doc_topic_distribution", "top_docs_per_topic",
    }
    assert result["n_docs"] == 2 and result["n_chunks_used"] == 4
    assert [score["k"] for score in result["auto_k_scores"]] == [2, 3]
    assert all(set(score) == {"k", "silhouette"} for score in result["auto_k_scores"])
