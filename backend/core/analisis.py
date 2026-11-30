from collections import Counter, defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from itertools import chain, combinations
from typing import Literal

import numpy as np
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.feature_extraction.text import CountVectorizer, TfidfVectorizer
from sklearn.metrics import silhouette_score

from backend.core.palabras_vacias import PALABRAS_VACIAS
from backend.schemas import (
    ANALYTICS_MIN_CHUNKS,
    ANALYTICS_MIN_DOCS,
    AnalyticsDoc,
    AnalyticsOut,
    AnalyticsPoint,
    AnalyticsShare,
    AnalyticsSimilarity,
    AnalyticsStats,
    AnalyticsTerm,
    AnalyticsTopic,
)

ANALISIS_VERSION = 2
UMBRAL_TERMINO_COMUN = 0.5


@dataclass
class Fragmentos:
    ids: list[str]
    textos: list[str]
    metas: list[dict]
    embeddings: np.ndarray


@dataclass
class Agrupacion:
    etiquetas: np.ndarray
    k: int
    puntajes: dict[int, float]


def _document_indices(f: Fragmentos) -> dict[str, list[int]]:
    indices = defaultdict(list)
    for index, (chunk_id, meta) in enumerate(zip(f.ids, f.metas)):
        doc_id = (meta or {}).get("doc_id") or chunk_id.split("|", 1)[0]
        indices[doc_id].append(index)
    return indices


def _document_stats(f: Fragmentos, indices: dict[str, list[int]]) -> list[AnalyticsDoc]:
    return [
        AnalyticsDoc(
            doc_id=doc_id,
            doc_title=(f.metas[positions[0]] or {}).get("doc_title") or "",
            pages=max(int((f.metas[i] or {}).get("page") or 0) for i in positions),
            chunks=len(positions),
            words=sum(len(f.textos[i].split()) for i in positions),
            topic_mix=[],
        )
        for doc_id, positions in indices.items()
    ]


def _collection_stats(docs: list[AnalyticsDoc]) -> AnalyticsStats:
    return AnalyticsStats(
        docs=len(docs),
        pages=sum(doc.pages for doc in docs),
        chunks=sum(doc.chunks for doc in docs),
        words=sum(doc.words for doc in docs),
    )


def estadisticas(f: Fragmentos) -> AnalyticsStats:
    return _collection_stats(_document_stats(f, _document_indices(f)))


def motivo_insuficiente(stats: AnalyticsStats) -> Literal["min_docs", "min_chunks"] | None:
    if stats.docs < ANALYTICS_MIN_DOCS:
        return "min_docs"
    if stats.chunks < ANALYTICS_MIN_CHUNKS:
        return "min_chunks"
    return None


def _indices_de_muestra(n: int, muestra: int, random_state: int) -> np.ndarray:
    if n <= muestra:
        return np.arange(n)
    return np.sort(np.random.default_rng(random_state).choice(n, muestra, replace=False))


def agrupar_temas(
    X: np.ndarray, ks: Iterable[int], random_state: int = 0, muestra: int = 2000,
) -> Agrupacion:
    n = len(X)
    sample = _indices_de_muestra(n, muestra, random_state)
    sampled_vectors = X[sample]
    scores: dict[int, float] = {}
    best_k = 1
    best_labels = np.zeros(n, dtype=int)
    for k in sorted(set(ks)):
        if not 2 <= k < n:
            continue
        labels = KMeans(n_clusters=k, n_init="auto", random_state=random_state).fit_predict(X)
        if len(np.unique(labels)) < k:
            continue
        try:
            score = silhouette_score(
                sampled_vectors, labels[sample], metric="cosine", random_state=random_state,
            )
        except Exception:
            continue
        scores[k] = float(score)
        if best_k == 1 or scores[k] > scores[best_k]:
            best_k, best_labels = k, labels
    return Agrupacion(best_labels, best_k, scores)


def nombre_de_respaldo(terms: list[AnalyticsTerm]) -> str:
    name = " y ".join(term.term for term in terms[:2])
    return name[:1].upper() + name[1:]


def nombres_de_respaldo(terminos_por_tema: list[list[AnalyticsTerm]]) -> list[str]:
    names = []
    used = set()
    for topic_id, terms in enumerate(terminos_por_tema):
        fallback = f"Tema {topic_id + 1}"
        candidates = chain(combinations(terms, 2), ((term,) for term in terms))
        for candidate in candidates:
            name = nombre_de_respaldo(list(candidate))
            if name and name.casefold() not in used:
                break
        else:
            name = fallback
        names.append(name)
        used.add(name.casefold())
    return names


def _topic_terms(texts_by_topic: list[list[str]]) -> list[list[AnalyticsTerm]]:
    options = dict(
        lowercase=True,
        token_pattern=r"(?u)\b[^\W\d_]{3,}\b",
    )
    topic_texts = [" ".join(texts) for texts in texts_by_topic]
    counter = CountVectorizer(binary=True, stop_words=sorted(PALABRAS_VACIAS), **options)
    try:
        presence = counter.fit_transform(chain.from_iterable(texts_by_topic))
    except ValueError:
        return [[] for _ in topic_texts]

    vocabulary = counter.get_feature_names_out()
    common = np.ones(len(vocabulary), dtype=bool)
    start = 0
    for texts in texts_by_topic:
        end = start + len(texts)
        counts = np.asarray(presence[start:end].sum(axis=0)).ravel()
        common &= counts >= len(texts) * UMBRAL_TERMINO_COMUN
        start = end

    stop_words = sorted(PALABRAS_VACIAS)
    vectorizer = TfidfVectorizer(
        stop_words=sorted(PALABRAS_VACIAS.union(vocabulary[common])),
        **options,
    )
    try:
        weights = vectorizer.fit_transform(topic_texts)
    except ValueError:
        # Si el filtro vacía el vocabulario, conserva el cálculo original.
        weights = vectorizer.set_params(stop_words=stop_words).fit_transform(topic_texts)
    vocabulary = vectorizer.get_feature_names_out()
    terms = []
    for row in weights:
        ranked = sorted(
            ((str(vocabulary[i]), float(weight)) for i, weight in zip(row.indices, row.data)
             if weight > 0),
            key=lambda item: (-item[1], item[0]),
        )
        terms.append([AnalyticsTerm(term=term, weight=round(float(weight), 4))
                      for term, weight in ranked[:8]])
    return terms


def _normalize_rows(vectors: np.ndarray) -> np.ndarray:
    norms = np.linalg.norm(vectors, axis=1, keepdims=True)
    return vectors / np.where(norms == 0, 1, norms)


def calcular_analisis(f: Fragmentos) -> AnalyticsOut:
    order = sorted(range(len(f.ids)), key=f.ids.__getitem__)
    f = Fragmentos(
        [f.ids[i] for i in order],
        [f.textos[i] for i in order],
        [f.metas[i] for i in order],
        f.embeddings[order],
    )
    doc_indices = _document_indices(f)
    docs = sorted(_document_stats(f, doc_indices), key=lambda doc: (doc.doc_title, doc.doc_id))
    stats = _collection_stats(docs)
    reason = motivo_insuficiente(stats)
    if reason is not None:
        return AnalyticsOut.insufficient(reason, stats)

    vectors = _normalize_rows(f.embeddings.astype(float, copy=False))
    n = len(vectors)
    random_state = 0
    sample_size = 2000
    grouping = agrupar_temas(vectors, range(2, min(5, n - 1) + 1), random_state, sample_size)
    sizes = np.bincount(grouping.etiquetas)
    label_order = sorted(range(grouping.k), key=lambda label: (-sizes[label], label))
    topic_by_label = np.empty(grouping.k, dtype=int)
    topic_by_label[label_order] = np.arange(grouping.k)
    topic_ids = topic_by_label[grouping.etiquetas]

    texts_by_topic = [[] for _ in label_order]
    for topic, text in zip(topic_ids, f.textos):
        texts_by_topic[topic].append(text)
    all_terms = _topic_terms(texts_by_topic)
    names = nombres_de_respaldo(all_terms)
    topics = [
        AnalyticsTopic(
            id=topic,
            label=names[topic],
            size=int(sizes[label]),
            color_slot=topic if topic < 3 else None,
            terms=terms,
        )
        for topic, (label, terms) in enumerate(zip(label_order, all_terms))
    ]

    sample = _indices_de_muestra(n, sample_size, random_state)
    sampled_vectors = vectors[sample]
    if sampled_vectors.shape[1] == 1:
        sampled_vectors = np.pad(sampled_vectors, ((0, 0), (0, 1)))
    # Con varianza nula, PCA sigue dando coordenadas aunque la razón de varianza sea indefinida.
    with np.errstate(invalid="ignore"):
        coordinates = PCA(n_components=2, svd_solver="full", random_state=random_state).fit_transform(
            sampled_vectors
        )
    points = [
        AnalyticsPoint(
            chunk_id=f.ids[i],
            doc_id=(f.metas[i] or {}).get("doc_id") or f.ids[i].split("|", 1)[0],
            page=int((f.metas[i] or {}).get("page") or 0),
            topic=int(topic_ids[i]),
            x=round(float(x), 4),
            y=round(float(y), 4),
        )
        for i, (x, y) in zip(sample, coordinates)
    ]

    centroids = []
    for doc in docs:
        indices = doc_indices[doc.doc_id]
        counts = Counter(topic_ids[indices].tolist())
        shares = [(topic, round(float(count / doc.chunks), 4))
                  for topic, count in sorted(counts.items())]
        doc.topic_mix = [
            AnalyticsShare(topic=topic, share=share) for topic, share in shares if share > 0
        ]
        centroids.append(vectors[indices].mean(axis=0))
    C = _normalize_rows(np.asarray(centroids))
    similarities = C @ C.T
    matrix = [[1.0] * len(docs) for _ in docs]
    for i in range(len(docs)):
        for j in range(i + 1, len(docs)):
            matrix[j][i] = matrix[i][j] = round(float(similarities[i, j]), 4)

    return AnalyticsOut(
        status="ok", reason=None, fingerprint=None, computed_at=None,
        stats=stats, topics=topics, docs=docs, points=points,
        similarity=AnalyticsSimilarity(doc_ids=[doc.doc_id for doc in docs], matrix=matrix),
    )
