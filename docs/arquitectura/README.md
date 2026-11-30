# Arquitectura

[Volver al inicio](../00-inicio.md)

Visión general del sistema: componentes, cómo se conectan y configuración. Se mantiene al día cuando un ADR lo cambia.

Estado: describe lo que hay en `main` tras F1 (interfaz Next.js con citas navegables) y F2 (pestaña Análisis), revisado el 2026-11-30. Las reglas de alcance, calidad y proceso están en los [criterios de desarrollo](criterios-desarrollo.md).

## Componentes

```
Navegador ──▶ Next.js (frontend/) ──/api/*──▶ FastAPI (backend/main.py)
                                                  │
                  ┌───────────────────────────────┼───────────────────────────┐
                  ▼                               ▼                           ▼
          core/orchestrator.py              core/rag.py                 core/pdf.py
          intención · plan ·                recuperación híbrida        extracción por página
          guardrails · citas                (embeddings + léxico)       chunking (tiktoken)
                  │                               │
                  ▼                               ▼
            core/llm.py                  core/vectorstore.py ──▶ vstore_chroma.py (Chroma)
       OpenAI o FAKE_LLM                                         vstore_mini.py   (almacén simple)
```

Next.js reescribe `/api/*` hacia el backend (`BACKEND_URL`), así que el navegador solo habla con el puerto 3000.

| Módulo | Responsabilidad |
| --- | --- |
| `frontend/app/` | Rutas: portada, espacio de trabajo de una colección (`/c/<colección>`: chat, fuentes y visor de PDF) y su pestaña Análisis (`/c/<colección>/analisis`). |
| `frontend/components/`, `frontend/lib/` | Componentes de interfaz, cliente de la API y utilidades. |
| `backend/main.py` | Crea la aplicación FastAPI, registra CORS (`CORS_ORIGINS`), los manejadores de error y los routers; en modo demo carga la colección ficticia al arrancar. |
| `backend/routers/` | `ingest` (subida de PDFs), `chat`, `collections` (config, colecciones, documentos, archivo original, borrado), `analytics` (análisis de una colección), `herramientas` (resumen, comparación por pares y global, clasificación; exigen LLM habilitado) y `debug` (`/healthz`, `/version`, `/debug/retrieval`). |
| `backend/schemas.py`, `backend/errores.py` | Contratos tipados de entrada y salida y errores con código estable. |
| `backend/settings.py` | Configuración con Pydantic Settings, leída de variables de entorno o de `.env`. |
| `backend/demo.py` | Colección ficticia, respuestas y análisis precalculados para usar la aplicación sin clave. |
| `core/orchestrator.py` | `run_chat`: detecta la intención por palabras clave, arma el plan de recuperación, reordena, aplica guardrails (confianza, cobertura, diversidad de fuentes), cae en un modo débil o se abstiene, y fuerza citas con documento y página. |
| `core/rag.py` | `retrieve`: búsqueda por embeddings más un refuerzo léxico para preguntas por entidades o cuando la confianza es baja. |
| `core/citas.py`, `core/marcadores.py` | Resolución de las citas a documento, página y pasaje. |
| `core/analisis.py`, `core/analisis_cache.py`, `core/nombres_temas.py` | Análisis de la colección: temas, similitud entre documentos, términos clave y estadísticas; caché del resultado y nombres de temas con el modelo (con respaldo si falla). |
| `core/llm.py` | `embed` y `chat` con OpenAI; con `FAKE_LLM=1`, versiones deterministas para pruebas sin clave. |
| `core/pdf.py` | Extracción con pdfplumber y chunks de 700 tokens con solape de 220. |
| `core/vectorstore.py` | Elige el almacén según `VSTORE_BACKEND` (`chroma` por defecto o `mini`). |

## Flujos

- **Ingesta:** PDF en memoria → páginas → chunks → embeddings → upsert con id `<hash_doc>|p<página>|c<chunk>|<hash_chunk>` y metadatos `doc_title`, `page`, `chunk_index`, `doc_id`. Cada subida admite hasta `MAX_FILES` archivos (5 por defecto).
- **Chat:** pregunta → intención → plan → recuperación híbrida → reordenamiento → guardrails → síntesis con citas (reintenta si falta la cita).
- **Cita navegable:** la respuesta lleva las citas con documento, página y pasaje; la interfaz abre el PDF original en esa página y resalta el pasaje.
- **Análisis:** embeddings de los fragmentos → agrupación en temas → mapa de calor de similitud entre documentos, términos clave y estadísticas por documento; el resultado se guarda en caché y los nombres de los temas los propone el modelo.
- **Modo demo:** con `DEMO_MODE=1` la aplicación carga una colección ficticia con respuestas y análisis precalculados y no necesita clave.

## Configuración

Variables de entorno (`.env.example` lista las habituales; el resto tiene valor por defecto en el código):

- Modelo: `OPENAI_API_KEY`, `LLM_MODEL`, `EMBEDDING_MODEL`, `FAKE_LLM`.
- Almacenamiento y demo: `DATA_DIR`, `VSTORE_BACKEND`, `DEMO_MODE`, `MAX_FILES`.
- Recuperación y guardrails: `RAG_TOPK`, `RERANK_TOPK`, `MIN_SCORE`, `MIN_MEAN_TOP`, `MIN_COVERAGE`, `MIN_DIVERSITY`, `MAX_CTX_CHARS`, `ALLOW_WEAK_FALLBACK`.
- Red: `BACKEND_URL` (frontend), `CORS_ORIGINS` (backend), `APP_VERSION`.

## Deuda técnica conocida

- `rag.augment` y `rag.answer` no se usan.
- El reordenamiento solo ordena por score (falta el cross-encoder).
- La intención se detecta por palabras clave.
- Sin autenticación ni límites de uso.
- Las llamadas al modelo son síncronas dentro de los endpoints: la comparación global, la clasificación y el nombrado de temas pueden tardar.
- Sin OCR para PDFs escaneados.
- Las capturas de referencia de Playwright son de Windows; el job de CI corre con `--ignore-snapshots`.
