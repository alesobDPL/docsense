import uuid
from io import BytesIO

from fastapi import APIRouter, Form, HTTPException, UploadFile

from backend.core.llm import embed, require_api_key
from backend.core.pdf import chunk_text
from backend.core.vectorstore import upsert_chunks
from backend.errores import ApiError
from backend.storage import _chunk_id, _sha1_hex, normalize_title


router = APIRouter()


@router.post("/ingest")
async def ingest(collection: str = Form(...), files: list[UploadFile] = []):
    if not collection:
        raise HTTPException(
            status_code=400, detail="El campo 'collection' es obligatorio."
        )
    if not files:
        raise HTTPException(status_code=400, detail="Debes subir al menos 1 PDF.")
    files = files[:5]

    chunks, metas, ids = [], [], []
    try:
        for f in files:
            name = normalize_title(f.filename or f"doc-{uuid.uuid4()}.pdf")
            if not name.lower().endswith(".pdf"):
                raise HTTPException(status_code=400, detail=f"'{name}' no es un PDF.")

            # leer el archivo COMPLETO en memoria
            data = await f.read()
            if not data:
                raise HTTPException(status_code=400, detail=f"'{name}' está vacío.")

            # === NUEVO: hash estable del PDF (namespace del doc) ===
            doc_hash = _sha1_hex(data, n=16)

            # abrir en memoria (sin usar /tmp)
            buf = BytesIO(data)

            # --- extracción y chunking por página ---
            import pdfplumber

            total_before = len(chunks)

            with pdfplumber.open(buf) as pdf:
                for page_idx, page in enumerate(pdf.pages, start=1):
                    text = page.extract_text() or ""
                    # Puedes limpiar texto aquí para estabilidad del hash (opcional):
                    # text = re.sub(r"-\n", "", text)  # juntar guiones de corte de línea
                    for c_idx, ch in enumerate(chunk_text(text)):
                        chunks.append(ch)
                        metas.append(
                            {
                                "doc_title": name,
                                "page": page_idx,
                                "chunk_index": c_idx,
                                "doc_id": doc_hash,  # <-- NUEVO: útil para filtros
                            }
                        )
                        # === NUEVO: ID que no colisiona al re-ingestar ===
                        ids.append(_chunk_id(doc_hash, page_idx, c_idx, ch))

            if len(chunks) == total_before:
                # No salió texto: probablemente escaneado
                raise HTTPException(
                    status_code=400,
                    detail=f"'{name}' no contiene texto extraíble (¿PDF escaneado?).",
                )

        # Embeddings + upsert (tu driver Chroma ya hace upsert o delete+add)
        require_api_key()
        upsert_chunks(collection, chunks, metas, ids, embed_fn=lambda xs: embed(xs))
        titles = sorted({m["doc_title"] for m in metas})
        return {"ok": True, "chunks": len(chunks), "docs": titles}

    except (ApiError, HTTPException):
        raise
    except Exception as e:
        print("[/ingest] ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Falló la indexación. Revisa la consola del backend para el error exacto.",
        )
