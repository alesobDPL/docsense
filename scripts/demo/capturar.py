"""Captura la colección, las cuatro respuestas y el análisis desde los endpoints locales."""

import argparse
import json
import logging
import os
import sys
from contextlib import redirect_stderr, redirect_stdout
from multiprocessing import get_context
from pathlib import Path
from tempfile import TemporaryDirectory

from dotenv import dotenv_values, load_dotenv

from generar_pdfs import DEMO, ROOT, construir_pdf


COLLECTION = "Ventisca Logística"
QUESTIONS = {
    "s1": "¿Qué temperatura deben mantener los envíos refrigerados?",
    "s2": "¿Cuánto tiempo se guardan los registros de temperatura?",
    "s3": "¿Cómo cambiaron los ingresos en 2025?",
    "s4": "¿Qué se hace si se corta la cadena de frío durante un traslado?",
}
RETRIEVAL_OPTIONS = (
    "RAG_TOPK", "RERANK_TOPK", "MIN_SCORE", "MIN_MEAN_TOP",
    "MIN_COVERAGE", "MIN_DIVERSITY", "MAX_CTX_CHARS", "ALLOW_WEAK_FALLBACK",
)


def write_json(path: Path, data: dict):
    path.parent.mkdir(parents=True, exist_ok=True)
    content = json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True)
    path.write_text(content + "\n", encoding="utf-8", newline="\n")


def capture():
    sys.path.insert(0, str(ROOT))
    from backend.main import create_app
    from backend.core import llm
    from backend.core.vectorstore import load_collection
    from backend.schemas import AnalyticsOut, DemoChatFile, DemoChunk, DemoCollectionFile
    from fastapi.testclient import TestClient

    sources = sorted((DEMO / "fuentes").glob("*.md"))
    uploads = [
        ("files", (source.with_suffix(".pdf").name, construir_pdf(source), "application/pdf"))
        for source in sources
    ]
    with TestClient(create_app()) as client:
        ingest = client.post("/ingest", data={"collection": COLLECTION}, files=uploads)
        ingest.raise_for_status()
        ids = ingest.json()["doc_ids"]
        files = {path.stem for path in (DEMO / "files").glob("*.pdf")}
        if len(ids) != 3 or set(ids) != files:
            raise ValueError("Los PDF indexados difieren de los generados. Ejecuta generar_pdfs.py.")

        docs = client.get(f"/collections/{COLLECTION}/docs")
        docs.raise_for_status()
        texts, metadata, chunk_ids = load_collection(COLLECTION)
        embeddings = llm.embed(texts)
        chunks = [
            DemoChunk(id=cid, text=text, meta=meta, embedding=vector)
            for cid, text, meta, vector in zip(chunk_ids, texts, metadata, embeddings, strict=True)
        ]
        collection = DemoCollectionFile(
            collection=COLLECTION,
            docs=sorted(docs.json(), key=lambda doc: doc["doc_id"]),
            chunks=sorted(chunks, key=lambda chunk: chunk.id),
        )

        chats = []
        for sid, question in QUESTIONS.items():
            payload = {"collection": COLLECTION, "suggestion_id": sid, "question": question}
            result = client.post("/chat", json=payload)
            result.raise_for_status()
            chat = DemoChatFile(suggestion_id=sid, question=question, response=result.json())
            if chat.response.abstained or not any(c.highlight for c in chat.response.citations):
                raise ValueError(f"La respuesta {sid} requiere una cita con resaltado.")
            metrics = chat.response.metrics
            chat.response.metrics = {
                key: metrics[key]
                for key in ("citations_missing", "ok", "confidence", "diversity", "need_diversity", "plan")
                if key in metrics
            }
            chats.append(chat)

        analysis = client.get(f"/collections/{COLLECTION}/analytics")
        analysis.raise_for_status()
        analytics = AnalyticsOut.model_validate(analysis.json())
        if analytics.status != "ok":
            reasons = {"min_docs": "faltan documentos", "min_chunks": "faltan fragmentos"}
            reason = reasons.get(analytics.reason, "el backend no indicó el motivo")
            raise ValueError(f"El análisis de la demo es insuficiente: {reason} ({analytics.reason}).")

    write_json(DEMO / "collection.json", collection.model_dump())
    for chat in chats:
        write_json(DEMO / "chat" / f"{chat.suggestion_id}.json", chat.model_dump())
    write_json(DEMO / "analytics.json", analytics.model_dump())


def capture_real():
    # El backend puede escribir el detalle de un error del proveedor en la consola.
    logging.disable(logging.CRITICAL)
    with open(os.devnull, "w") as sink, redirect_stdout(sink), redirect_stderr(sink):
        try:
            capture()
        except Exception:
            raise SystemExit("Falló la captura real. Revisa la configuración y los PDF.") from None


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--real", action="store_true", help="Usa la clave de quien ejecuta la captura.")
    args = parser.parse_args()
    if args.real:
        load_dotenv(ROOT / ".env")
        if os.environ.get("FAKE_LLM", "0").lower() not in {"0", "false", "no", "off"}:
            print("La captura real requiere desactivar FAKE_LLM.", file=sys.stderr)
            return 1
        if not os.environ.get("OPENAI_API_KEY", "").strip():
            print("La captura real requiere OPENAI_API_KEY.", file=sys.stderr)
            return 1
    elif os.environ.get("FAKE_LLM") != "1":
        print("Para capturar la demo en modo de prueba, define FAKE_LLM=1.", file=sys.stderr)
        return 1

    defaults = dotenv_values(ROOT / ".env.example")
    os.environ.update({key: defaults[key] for key in RETRIEVAL_OPTIONS})
    with TemporaryDirectory(prefix="ventisca-") as data_dir:
        os.environ.update(DATA_DIR=data_dir, DEMO_MODE="0", VSTORE_BACKEND="chroma",
                          ANONYMIZED_TELEMETRY="false")
        # El proceso libera los archivos del índice antes de borrar la carpeta en Windows.
        worker = get_context("spawn").Process(target=capture_real if args.real else capture)
        worker.start()
        worker.join()
        return 0 if worker.exitcode == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
