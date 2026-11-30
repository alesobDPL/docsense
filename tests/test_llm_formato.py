from types import SimpleNamespace
from unittest.mock import Mock

from backend.core import llm
from backend.settings import get_settings


def test_chat_envia_response_format_solo_si_se_indica(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("FAKE_LLM", "0")
    monkeypatch.setenv("DEMO_MODE", "0")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    get_settings.cache_clear()
    response = SimpleNamespace(choices=[SimpleNamespace(
        message=SimpleNamespace(content="Respuesta de prueba"),
    )])
    create = Mock(return_value=response)
    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    monkeypatch.setattr(llm, "_openai_client", Mock(return_value=client))
    messages = [{"role": "user", "content": "Responde en JSON"}]
    response_format = {"type": "json_object"}

    try:
        assert llm.chat(messages, model="modelo-de-prueba", response_format=response_format) == "Respuesta de prueba"
        create.assert_called_once_with(
            model="modelo-de-prueba", messages=messages, temperature=0.2,
            response_format=response_format,
        )
        create.reset_mock()

        assert llm.chat(messages, model="modelo-de-prueba") == "Respuesta de prueba"
        create.assert_called_once_with(model="modelo-de-prueba", messages=messages, temperature=0.2)
    finally:
        get_settings.cache_clear()
