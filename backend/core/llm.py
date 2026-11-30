import hashlib
import random
import re
from functools import lru_cache

from openai import OpenAI

from backend.errores import LlmDisabledError, MissingApiKeyError
from backend.settings import get_settings


def _vector_from_text(text: str, dim: int = 1536) -> list[float]:
    """Genera un embedding determinista para pruebas."""
    digest = hashlib.sha1((text or "").encode("utf-8")).digest()
    seed = int.from_bytes(digest[:8], "big", signed=False)
    rng = random.Random(seed)
    vector = [rng.uniform(-1.0, 1.0) for _ in range(dim)]
    norm = (sum(value * value for value in vector) ** 0.5) or 1.0
    return [value / norm for value in vector]


def _fake_chat(messages) -> str:
    user = "".join(
        (message.get("content") or "") + "\n"
        for message in messages or []
        if message.get("role") == "user"
    )
    if re.search(r"(?m)^\[1\] \(", user):
        return "Respuesta de prueba [1]."
    return "Respuesta de prueba."


def require_api_key() -> str | None:
    settings = get_settings()
    if not settings.fake_llm and not settings.openai_api_key:
        raise MissingApiKeyError()
    return settings.openai_api_key


@lru_cache(maxsize=1)
def _openai_client(api_key: str | None) -> OpenAI:
    return OpenAI(api_key=api_key)


def require_llm_enabled() -> None:
    if get_settings().demo_mode:
        raise LlmDisabledError("El modelo está deshabilitado en modo demo.")


def embed(texts, model: str | None = None):
    require_llm_enabled()
    settings = get_settings()
    if settings.fake_llm:
        if isinstance(texts, str):
            texts = [texts]
        return [_vector_from_text(text) for text in texts]

    client = _openai_client(require_api_key())
    response = client.embeddings.create(
        model=settings.embedding_model if model is None else model,
        input=texts,
    )
    return [item.embedding for item in response.data]


def chat(
    messages, model: str | None = None, temperature: float = 0.2,
    response_format: dict | None = None,
) -> str:
    require_llm_enabled()
    settings = get_settings()
    if settings.fake_llm:
        return _fake_chat(messages)

    client = _openai_client(require_api_key())
    options = {} if response_format is None else {"response_format": response_format}
    return client.chat.completions.create(
        model=settings.llm_model if model is None else model,
        messages=messages,
        temperature=temperature,
        **options,
    ).choices[0].message.content
