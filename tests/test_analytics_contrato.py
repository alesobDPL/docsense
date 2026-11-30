from unittest.mock import Mock

import pytest

from backend.errores import LlmDisabledError, MissingApiKeyError
from backend.routers import analytics
from backend.schemas import AnalyticsOut, AnalyticsStats
from backend.storage import analytics_path, write_atomic


@pytest.mark.parametrize("name", ["..%2F", "x" * 81])
def test_nombre_invalido_da_400(client, name):
    response = client.get(f"/collections/{name}/analytics")
    assert response.status_code == 400
    assert response.json()["code"] == "invalid_collection"


def test_fallo_inesperado_da_analytics_failed(client, monkeypatch):
    monkeypatch.setattr(analytics, "obtener_analisis", Mock(side_effect=RuntimeError()))
    response = client.get("/collections/Guías/analytics")
    assert response.status_code == 500
    assert response.json()["code"] == "analytics_failed"
    assert response.json()["message"]


@pytest.mark.parametrize(("error", "status", "code"), [
    (MissingApiKeyError(), 503, "missing_api_key"),
    (LlmDisabledError("Modo demo."), 403, "demo_read_only"),
])
def test_error_de_api_pasa_tal_cual(client, monkeypatch, error, status, code):
    monkeypatch.setattr(analytics, "obtener_analisis", Mock(side_effect=error))
    response = client.get("/collections/Guías/analytics")
    assert response.status_code == status
    assert response.json() == {"code": code, "message": str(error)}


@pytest.mark.parametrize(("query", "refresh"), [("?refresh=1", True), ("", False)])
def test_refresh_llega_al_servicio(client, monkeypatch, query, refresh):
    result = AnalyticsOut.insufficient("min_docs", AnalyticsStats(docs=1, pages=1, chunks=1, words=4))
    service = Mock(return_value=result)
    monkeypatch.setattr(analytics, "obtener_analisis", service)
    response = client.get(f"/collections/ Ｇｕías /analytics{query}")
    assert response.status_code == 200
    assert response.json() == result.model_dump()
    service.assert_called_once_with("Guías", refresh)


def test_delete_borra_la_cache(client):
    path = analytics_path("Guías")
    write_atomic(path, b"{}")
    assert path.is_file()
    assert client.delete("/collections/Guías").status_code == 200
    assert not path.exists()


def test_insufficient_deja_listas_vacias():
    stats = AnalyticsStats(docs=1, pages=3, chunks=5, words=20)
    result = AnalyticsOut.insufficient("min_docs", stats)
    assert (result.status, result.reason, result.stats) == ("insufficient", "min_docs", stats)
    assert result.topics == result.docs == result.points == []
    assert result.similarity.doc_ids == result.similarity.matrix == []
    assert result.fingerprint is None
    assert result.computed_at is None
