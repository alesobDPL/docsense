import hashlib
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from pydantic import ValidationError

from backend.core import analisis, llm, vectorstore
from backend.core.nombres_temas import nombrar_temas
from backend.schemas import AnalyticsOut
from backend.storage import analytics_path, write_atomic


def huella(ids: list[str]) -> str:
    parameters = f"k=2-5;muestra=2000;terminos=8;version={analisis.ANALISIS_VERSION}"
    payload = "\n".join(sorted(ids)) + "\n" + parameters
    return hashlib.sha1(payload.encode("utf-8")).hexdigest()


def _read_cache(path: Path, fingerprint: str) -> AnalyticsOut | None:
    try:
        cached = AnalyticsOut.model_validate_json(path.read_bytes())
    except (OSError, ValidationError):
        return None
    if cached.status == "ok" and cached.fingerprint == fingerprint:
        return cached
    return None


def _topic_excerpts(
    fragments: analisis.Fragmentos, result: AnalyticsOut,
) -> dict[int, list[str]]:
    index_by_id = {chunk_id: index for index, chunk_id in enumerate(fragments.ids)}
    indices_by_topic: dict[int, list[int]] = defaultdict(list)
    for point in result.points:
        indices_by_topic[point.topic].append(index_by_id[point.chunk_id])

    excerpts = {topic.id: [] for topic in result.topics}
    for topic_id, indices in indices_by_topic.items():
        vectors = fragments.embeddings[indices]
        norms = np.linalg.norm(vectors, axis=1, keepdims=True)
        vectors = vectors / np.where(norms == 0, 1, norms)
        centroid = vectors.mean(axis=0)
        centroid_norm = np.linalg.norm(centroid)
        if centroid_norm:
            centroid /= centroid_norm
        scores = vectors @ centroid
        ranked = sorted(
            zip(indices, scores), key=lambda item: (-item[1], fragments.ids[item[0]]),
        )
        excerpts[topic_id] = [fragments.textos[index][:300] for index, _ in ranked[:3]]
    return excerpts


def obtener_analisis(collection: str, refresh: bool) -> AnalyticsOut:
    texts, metas, ids, embeddings = vectorstore.load_with_embeddings(collection)
    fragments = analisis.Fragmentos(ids, texts, metas, np.asarray(embeddings, dtype=float))
    stats = analisis.estadisticas(fragments)
    reason = analisis.motivo_insuficiente(stats)
    if reason is not None:
        return AnalyticsOut.insufficient(reason, stats)

    fingerprint = huella(ids)
    path = analytics_path(collection)
    if not refresh:
        cached = _read_cache(path, fingerprint)
        if cached is not None:
            return cached

    llm.require_api_key()
    result = analisis.calcular_analisis(fragments)
    names = nombrar_temas(result.topics, _topic_excerpts(fragments, result))
    for topic in result.topics:
        if topic.id in names:
            topic.label = names[topic.id]
    result.fingerprint = fingerprint
    result.computed_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    write_atomic(path, result.model_dump_json().encode("utf-8"))
    return result
