from pathlib import Path

from backend.settings import get_settings


def test_valores_por_defecto(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    for key in ("LLM_MODEL", "EMBEDDING_MODEL", "DATA_DIR", "DEMO_MODE", "VSTORE_BACKEND", "CORS_ORIGINS"):
        monkeypatch.delenv(key, raising=False)
    get_settings.cache_clear()

    settings = get_settings()

    assert (settings.llm_model, settings.embedding_model, settings.vstore_backend) == (
        "gpt-4o-mini", "text-embedding-3-small", "chroma"
    )
    assert settings.data_dir == Path("data")
    assert settings.demo_mode is False
    assert settings.cors_origins == ["http://localhost:3000"]


def test_origenes_separados_por_coma(monkeypatch):
    monkeypatch.setenv("CORS_ORIGINS", "https://uno.test, https://dos.test")
    get_settings.cache_clear()

    assert get_settings().cors_origins == ["https://uno.test", "https://dos.test"]
