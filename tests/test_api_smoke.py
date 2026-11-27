# tests/test_chat_endpoint_happy.py
import backend.core.orchestrator as orch

def test_chat_endpoint_happy(monkeypatch, client):
    def fake_run_chat(q, collection, retrieve_fn, llm_complete):
        doc_id = "aaaaaaaaaaaaaaaa"
        chunk_id = f"{doc_id}|p0001|c0000|f7ff9e8b7bb2"
        return {
            "answer": "Hola [1].",
            "abstained": False,
            "intent": "answer",
            "evidence": [
                {"text": "Hola", "meta": {"doc_title": "Doc.pdf", "page": 1}, "id": chunk_id, "score": 0.8}
            ],
            "chunks_used": [{"doc": "Doc.pdf", "doc_id": doc_id, "page": 1, "chunk_id": chunk_id, "score": 0.8}],
            "metrics": {"citations_missing": False},
        }
    monkeypatch.setattr(orch, "run_chat", fake_run_chat)
    r = client.post("/chat", json={"collection":"default", "question":"hola"})
    assert r.status_code == 200
    data = r.json()
    assert "[1]" in data["answer"]
    assert [(citation["n"], citation["doc_title"]) for citation in data["citations"]] == [(1, "Doc.pdf")]
    assert data["abstained"] is False
