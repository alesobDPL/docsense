# F1 · Espacio de trabajo con citas navegables: plan de implementación

[Volver a los planes](README.md) · [Diseño](../specs/2026-11-26-interfaz-citas-analisis-design.md) · [Hoja de ruta](../../hoja-de-ruta.md)

Estado: **Aprobado** el 2026-11-27.

> **Para quien implementa:** cada tarea es un encargo a Codex con su rama y su worktree. Los pasos usan casillas (`- [ ]`). Se sigue TDD: prueba que falla, implementación mínima, prueba que pasa, commit.

**Objetivo:** reemplazar Streamlit por una interfaz Next.js en la que cada cita de una respuesta abre el PDF en la página citada con el pasaje resaltado. Tiene tema claro y oscuro y un modo demo sin costo.

**Arquitectura:**
- El backend FastAPI se reorganiza en `create_app()` con `lifespan`, routers y modelos Pydantic.
- El backend guarda cada PDF subido.
- La respuesta del chat trae marcadores `[n]` y una lista `citations`; cada cita lleva su pasaje y sus rectángulos, calculados con pdfplumber.
- El frontend es Next.js con App Router: reenvía `/api/*` al backend y dibuja los rectángulos sobre la página que renderiza react-pdf.

**Tecnología:**
- **Backend:** Python 3.11, FastAPI, Pydantic v2, pdfplumber y Chroma.
- **Frontend:** Next.js (la versión estable vigente) y TypeScript estricto.
- **Interfaz:** Tailwind con shadcn/ui sobre Radix, TanStack Query, react-pdf, next-themes, lucide-react, y Geist con next/font.
- **Pruebas:** pytest, Vitest con Testing Library, Playwright y axe.

**Diseño:** [2026-11-26-interfaz-citas-analisis-design.md](../specs/2026-11-26-interfaz-citas-analisis-design.md), Aprobado el 2026-11-26. Quien implementa lee el plan y la sección del diseño que cita cada tarea.

## Restricciones globales

Valen para todas las tareas:

- **Modelos:** `LLM_MODEL` con valor por defecto `gpt-4o-mini` y `EMBEDDING_MODEL` con `text-embedding-3-small`. Ningún nombre de modelo va escrito fuera de `backend/settings.py`.
- **Clave de OpenAI:** se lee solo de `OPENAI_API_KEY` en `.env`, que nunca se versiona.
  - Si falta fuera del modo demo, el backend arranca igual, y `/chat` e `/ingest` responden 503 con `{"code": "missing_api_key", "message": …}`.
  - La interfaz nunca pide la clave.
- **Errores de la API:** usan siempre el cuerpo `{"code": str, "message": str}`. Estos son los códigos de F1:

  | Código | HTTP | Cuándo |
  | --- | --- | --- |
  | `missing_api_key` | 503 | Falta la clave de OpenAI fuera del modo demo |
  | `demo_read_only` | 403 | Subir o borrar en modo demo |
  | `invalid_doc_id` | 400 | El `doc_id` no es hexadecimal de 16 caracteres |
  | `file_not_found` | 404 | No hay archivo guardado para ese documento |
  | `not_pdf` | 400 | El archivo subido no es un PDF |
  | `too_many_files` | 400 | Se suben más de 5 archivos |
  | `empty_file` | 400 | El archivo subido está vacío |
  | `no_text` | 400 | El PDF no tiene texto extraíble |
  | `empty_question` | 400 | La pregunta está vacía |

- **Archivos guardados:** van en `DATA_DIR/files/<col>/<doc_id>.pdf`.
  - `<col>` es `sha1(nombre).hexdigest()[:16]`.
  - `doc_id` debe cumplir `^[0-9a-f]{16}$`.
- **Configuración:**

  | Variable | Por defecto |
  | --- | --- |
  | `DATA_DIR` | `data` |
  | `DEMO_MODE` | `0` |
  | `VSTORE_BACKEND` | `chroma` |
  | `BACKEND_URL` | `http://backend:8000` |
  | `CORS_ORIGINS` | `http://localhost:3000`, varios separados por coma |

- **Interfaz en español:** mayúscula solo al inicio. Todo texto visible vive en `frontend/lib/textos.ts`.
- **Sin colores directos en componentes:** ningún componente usa un hexadecimal. Los colores salen de las variables CSS de [Tokens](../specs/2026-11-26-interfaz-citas-analisis-design.md#tokens).
- **Íconos:** solo lucide-react, nunca emojis.
- **Accesibilidad:**
  - contraste de al menos 4,5:1 en texto y 3:1 en controles y anillo de foco;
  - controles táctiles de al menos 44 × 44 px en tableta y móvil;
  - sin desplazamiento horizontal de la página;
  - se respeta `prefers-reduced-motion`.
- **Pruebas:** CI corre todo sin clave de OpenAI (`FAKE_LLM=1`, `OPENAI_API_KEY=sk-test`). Ninguna prueba hace una llamada real a OpenAI.
- **Nombres del repositorio:** ningún archivo nuevo menciona el proyecto de origen ni a terceros.
- **Contenido de demo:** la empresa inventada es *Ventisca Logística*, de cadena de frío y sin parecido con una organización real. Cada PDF de demo lleva al pie «Documento ficticio para demostración».

## Foco de revisión

Estas son las cinco entradas con más probabilidad de romper algo a una persona usuaria. Cada una tiene su prueba en la tarea dueña del código.

1. **PDF sin texto, por ejemplo escaneado.** Lo esperado: 400 `no_text` con un mensaje claro; no se guarda archivo ni se indexa nada. Prueba en T1.1.
2. **El modelo cita `[7]` con solo 3 evidencias.** Lo esperado: el marcador se elimina, las citas válidas se renumeran 1…k y no hay cita sin datos. Prueba en T1.3.
3. **Nombre de colección o `doc_id` malicioso en la ruta del archivo**, por ejemplo `../../etc` o `..%2f`. Lo esperado: 400 `invalid_doc_id`; ninguna ruta sale de `DATA_DIR/files`. Pruebas en T0.1 y T1.1.
4. **Pasaje partido por un salto de línea o una palabra cortada con guion.** Lo esperado: aun así se resalta, con un rectángulo por línea. Prueba en T1.2.
5. **Un PDF de 10 MB, o el mismo PDF subido dos veces.** Lo esperado:
   - el de 10 MB se indexa y se sirve idéntico;
   - al resubir, el documento no aparece dos veces, la cantidad de fragmentos no cambia y el archivo se reemplaza.

   Prueba en T1.1, más la verificación manual del reenvío en T4.1.

---

## Lote 0 · Contratos compartidos

### T0.1 · Contratos del backend y reorganización en routers

**Archivos:**
- Crear:
  - `backend/schemas.py`
  - `backend/settings.py`
  - `backend/errores.py`
  - `backend/storage.py`
  - `backend/core/citas.py` (stubs)
  - `backend/routers/__init__.py`
  - `backend/routers/collections.py`
  - `backend/routers/ingest.py`
  - `backend/routers/chat.py`
  - `backend/routers/debug.py`
  - `backend/routers/herramientas.py`
  - `requirements-dev.txt`
- Modificar:
  - `backend/main.py`, que queda en `create_app()`, `lifespan`, CORS, manejadores y routers
  - `backend/core/vectorstore.py`, con el valor por defecto `chroma`
  - `backend/requirements.txt`, con `pydantic==2.11.*` y `pydantic-settings` compatibles con `pydantic_core` 2.33.2
  - `.env.example`
  - `backend/core/llm.py`, que lee `llm_model` y `embedding_model` de settings y lanza `MissingApiKeyError` si falta la clave fuera de modo FAKE
  - `tests/conftest.py`, que suma la fixture `client`: `DATA_DIR=tmp_path`, `FAKE_LLM=1`, `get_settings.cache_clear()` y `TestClient(create_app())`
  - los imports de `tests/*.py`, que pasan a `from backend.main import create_app`
- Borrar: `requirements.txt` de la raíz
- Pruebas:
  - `tests/test_contratos.py`
  - `tests/test_storage_rutas.py`
  - `tests/test_settings.py`

**Interfaces:**
- Consume: el código actual de `backend/main.py` y `backend/core/*`.
- Produce, en `backend/schemas.py`, estos modelos Pydantic v2:
  - `ConfigOut(demo: bool, model: str, max_files: int, version: str)`
  - `CollectionOut(name: str, docs: int, chunks: int)`
  - `DocOut(doc_id: str, doc_title: str, pages: int, chunks: int, has_file: bool)`
  - `Rect(x0: float, top: float, x1: float, bottom: float)`
  - `Highlight(page_width: float, page_height: float, rects: list[Rect])`
  - `Citation(n: int, doc_id: str, doc_title: str, page: int, chunk_id: str, score: float, quote: str, highlight: Highlight | None)`
  - `ChunkUsed(doc: str, doc_id: str, page: int, chunk_id: str, score: float)`
  - `ChatRequest(question: str, collection: str, suggestion_id: str | None = None)`
  - `ChatResponse(answer: str, intent: str, abstained: bool, citations: list[Citation], chunks_used: list[ChunkUsed], metrics: dict)`
  - `IngestResponse(ok: bool, chunks: int, docs: list[str], doc_ids: list[str])`
  - `ErrorOut(code: str, message: str)`
  - `DemoChunk(id: str, text: str, meta: dict, embedding: list[float])`
  - `DemoCollectionFile(collection: str, docs: list[DocOut], chunks: list[DemoChunk])`
  - `DemoChatFile(suggestion_id: str, question: str, response: ChatResponse)`
- Produce, en `backend/settings.py`: `Settings` y `get_settings() -> Settings`, con caché que las pruebas limpian con `get_settings.cache_clear()`. Campos:
  - `llm_model`, `embedding_model`
  - `data_dir: Path`
  - `demo_mode: bool`
  - `vstore_backend`
  - `cors_origins: list[str]`
  - `openai_api_key: str | None`
  - `fake_llm: bool`
  - `max_files: int = 5`
- Produce, en `backend/errores.py`:
  - `ApiError(Exception)`, con `status: int`, `code: str` y `message: str`;
  - sus subclases `MissingApiKeyError` (503), `DemoReadOnlyError` (403), `InvalidDocIdError` (400) y `FileNotFoundApiError` (404);
  - `LlmDisabledError(Exception)`, que solo usa el modo demo.

  Un manejador en `create_app` convierte cualquier `ApiError` en `ErrorOut`.
- Produce, en `backend/storage.py`:
  - `validate_doc_id(doc_id: str) -> str`, que lanza `InvalidDocIdError`;
  - `collection_dir(collection: str) -> Path`;
  - `pdf_path(collection: str, doc_id: str) -> Path`;
  - `has_file(collection: str, doc_id: str) -> bool`.
- Produce, en `tests/conftest.py`: la fixture `client`. Las fixtures de PDF no van en conftest: cada prueba las importa de `tests/fixtures/*.py`.
- Produce, en `backend/core/citas.py`, dos stubs que T1.2 reemplaza:
  - `select_quote(chunk_text: str, answer_sentence: str) -> str`, que devuelve `chunk_text[:200]`;
  - `locate_quote(pdf: Path, page: int, quote: str) -> Highlight | None`, que devuelve `None`.
- Produce: `backend.main.create_app() -> FastAPI`, y `app = create_app()` a nivel de módulo.

- [ ] **Paso 1: escribir las pruebas que fallan**

```python
# tests/test_storage_rutas.py
@pytest.mark.parametrize("bad", ["../../etc/passwd", "..%2f..%2f", "ABCDEF0123456789", "abc", "0123456789abcdef0", ""])
def test_validate_doc_id_rechaza(bad):
    with pytest.raises(InvalidDocIdError):
        validate_doc_id(bad)

def test_pdf_path_queda_dentro_de_data_dir(tmp_path, monkeypatch):
    monkeypatch.setenv("DATA_DIR", str(tmp_path)); get_settings.cache_clear()
    p = pdf_path("../../fuera", "0123456789abcdef")
    assert p.resolve().is_relative_to((tmp_path / "files").resolve())
    assert p.parent.name == hashlib.sha1(b"../../fuera").hexdigest()[:16]
    assert p.name == "0123456789abcdef.pdf"

# tests/test_settings.py
def test_valores_por_defecto(monkeypatch):
    for k in ["LLM_MODEL", "EMBEDDING_MODEL", "DATA_DIR", "DEMO_MODE", "VSTORE_BACKEND", "CORS_ORIGINS"]:
        monkeypatch.delenv(k, raising=False)
    get_settings.cache_clear(); s = get_settings()
    assert (s.llm_model, s.embedding_model, s.vstore_backend) == ("gpt-4o-mini", "text-embedding-3-small", "chroma")
    assert s.data_dir == Path("data") and s.demo_mode is False
    assert s.cors_origins == ["http://localhost:3000"]

# tests/test_contratos.py
def test_debug_retrieval_definido_una_vez():
    rutas = [r for r in create_app().routes if getattr(r, "path", "") == "/debug/retrieval"]
    assert len(rutas) == 1

def test_api_error_usa_cuerpo_comun():
    app = create_app()
    @app.get("/_boom")
    def boom(): raise MissingApiKeyError()
    r = TestClient(app).get("/_boom")
    assert r.status_code == 503 and r.json()["code"] == "missing_api_key" and r.json()["message"]

def test_citation_highlight_admite_null():
    c = Citation(n=1, doc_id="0123456789abcdef", doc_title="A", page=1, chunk_id="x", score=0.5, quote="q", highlight=None)
    assert c.model_dump()["highlight"] is None

def test_cors_no_es_abierto():
    r = TestClient(create_app()).options("/healthz", headers={"Origin": "http://evil.test", "Access-Control-Request-Method": "GET"})
    assert r.headers.get("access-control-allow-origin") != "*"
```

- [ ] **Paso 2: correr las pruebas y confirmar que fallan.** Comando: `pytest tests/test_storage_rutas.py tests/test_settings.py tests/test_contratos.py -q`. Se espera FAIL por imports inexistentes.
- [ ] **Paso 3: implementar las interfaces de arriba.**
  - Los endpoints actuales pasan **sin cambiar su comportamiento** al router que les corresponde:

    | Router | Endpoints |
    | --- | --- |
    | `collections.py` | listado de documentos y `DELETE` |
    | `ingest.py` | `/ingest` |
    | `chat.py` | `/chat` |
    | `debug.py` | una sola `/debug/retrieval` (la segunda definición), `/healthz` y `/version` |
    | `herramientas.py` | `/summary`, `/compare`, `/compare/global` y `/classify` |

  - Los helpers compartidos (`_sha1_hex`, `_chunk_id`, `normalize_title`) van a `backend/storage.py`.
  - `on_event("startup")` se reemplaza por `lifespan`.
  - CORS usa `settings.cors_origins`.
  - `requirements-dev.txt` contiene `-r backend/requirements.txt`, `pytest`, `httpx` y `reportlab`.
  - `.env.example` lista las variables de [Configuración](../specs/2026-11-26-interfaz-citas-analisis-design.md#configuración), con `OPENAI_API_KEY=` vacío.
- [ ] **Paso 4: correr toda la suite.** Comando: `pytest -q`. Se espera PASS, incluidas las 5 pruebas existentes con sus imports actualizados.
- [ ] **Paso 5: commit.** Mensaje: `refactor(backend): contratos pydantic, settings y routers`.

### T0.2 · Esqueleto del frontend, tokens, textos y tipos

**Archivos:**
- Crear en `frontend/`:
  - configuración: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `tailwind.config.ts`, `components.json` (shadcn), `vitest.config.ts`, `vitest.setup.ts`, `.eslintrc.json`
  - `app/globals.css`, `app/layout.tsx`, `app/providers.tsx`
  - `lib/textos.ts`, `lib/api/types.ts`, `lib/api/errores.ts`, `lib/cn.ts`
  - `components/comun/EmptyState.tsx`, `Skeleton.tsx`, `ErrorBanner.tsx`, `Toast.tsx`
  - `components/ui/*`, generados por shadcn: tabs, dropdown-menu, sheet, tooltip, dialog, toast
- Modificar `.github/workflows/ci.yml` (ya existe) para añadir el job `frontend`.
- Pruebas: `frontend/components/comun/comun.test.tsx`, `frontend/lib/textos.test.ts`.

> El `frontend/app.py` y el `frontend/requirements.txt` de Streamlit **no se tocan** hasta T4.2.

**Interfaces:**
- Consume: los modelos de `backend/schemas.py` de T0.1, copiados a mano a TypeScript.
- Produce, en `lib/api/types.ts`, los tipos espejo con los mismos nombres de campo en snake_case: `Config`, `Collection`, `Doc`, `Rect`, `Highlight`, `Citation`, `ChunkUsed`, `ChatRequest`, `ChatResponse`, `IngestResponse`, `ApiErrorBody`; y además `ChatMessage = {id: string, role: "user" | "assistant", text: string, response?: ChatResponse}`.
- Produce, en `lib/api/errores.ts`: `class ApiError extends Error { status: number; code: string }`.
- Produce, en `lib/textos.ts`, un objeto `textos` congelado (`as const`) con todos los textos de F1, agrupados en `app`, `header`, `fuentes`, `subida`, `chat`, `visor`, `errores` y `demo`. Incluye literalmente:
  - «Modo demo · sin costo»;
  - «Indexando N documentos…», como función `indexando(n: number)`;
  - «Buscando en N documentos…», como función `buscando(n: number)`;
  - «No pude marcar el pasaje exacto; está en esta página.»;
  - «Citado en la respuesta [n]», como función `citadoEn(n: number)`;
  - `ariaCita(n: number, doc: string, page: number)`, que devuelve «Cita n: documento, página p»;
  - `preguntasDesdeTitulos(titulos: string[]): string[]`, que devuelve como máximo 4;
  - un mensaje por cada código de error de las Restricciones globales;
  - el texto de demo para preguntas libres;
  - `textos.demo.sugeridas`: arreglo de `{id, text}` con `id` de `"s1"` a `"s4"` y las 4 preguntas de la tabla de T3.3.
- Produce: `EmptyState({icon, title, body, action?})`, `Skeleton({className})`, `ErrorBanner({message, onRetry?})` y `Toast`.
- Produce: en `next.config.ts`, `output: "standalone"` y `rewrites` de `/api/:path*` a `${BACKEND_URL}/:path*`.
- Produce: en `app/providers.tsx`, `ThemeProvider` de next-themes (`attribute="class"`, `defaultTheme="system"`) y `QueryClientProvider`.

- [ ] **Paso 1: escribir las pruebas que fallan**

```tsx
// frontend/lib/textos.test.ts
test("aria de cita", () => expect(textos.chat.ariaCita(2, "Política de datos", 4)).toBe("Cita 2: Política de datos, página 4"));
test("indexando", () => expect(textos.subida.indexando(3)).toBe("Indexando 3 documentos…"));
test("cada código de error tiene mensaje", () => {
  for (const c of ["missing_api_key","demo_read_only","invalid_doc_id","file_not_found","not_pdf","too_many_files","empty_file","no_text","empty_question"])
    expect(textos.errores[c as keyof typeof textos.errores]).toBeTruthy();
});
test("preguntas desde títulos: máximo 4", () => expect(textos.chat.preguntasDesdeTitulos(["a","b","c","d","e"]).length).toBeLessThanOrEqual(4));

// frontend/components/comun/comun.test.tsx
test("ErrorBanner muestra Reintentar solo con onRetry", async () => {
  const onRetry = vi.fn();
  const { rerender } = render(<ErrorBanner message="x" />);
  expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
  rerender(<ErrorBanner message="x" onRetry={onRetry} />);
  await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(onRetry).toHaveBeenCalledOnce();
});
test("ErrorBanner es role=alert", () => { render(<ErrorBanner message="x" />); expect(screen.getByRole("alert")).toBeInTheDocument(); });
```

- [ ] **Paso 2: correr las pruebas y confirmar que fallan.** Comando: `cd frontend && npm test -- --run`. Se espera FAIL porque los módulos no existen.
- [ ] **Paso 3: implementar.**
  - `globals.css` copia los tokens de la tabla [Tokens](../specs/2026-11-26-interfaz-citas-analisis-design.md#tokens) del diseño: los claros en `:root` y los oscuros en `.dark`.
  - Tailwind expone esos tokens como colores (`bg-surface`, `text-ink`, `bg-hl`…).
  - Geist y Geist Mono se cargan con next/font en `layout.tsx`.
  - En CI, el job `frontend` corre sobre Node LTS con `npm ci`, `npm run lint`, `npm test -- --run` y `npm run build`, con `working-directory: frontend`.
- [ ] **Paso 4: verificar.** Comando: `cd frontend && npm test -- --run && npm run build`. Se espera PASS y un build sin errores de tipos.
- [ ] **Paso 5: commit.** Mensaje: `feat(frontend): esqueleto next, tokens, textos y tipos`.

---

## Lote 1 · Backend de archivos y citas

### T1.1 · Guardar y servir PDFs; colecciones y documentos

**Archivos:**
- Modificar:
  - `backend/storage.py`, que suma guardar, borrar y comprobar archivos
  - `backend/routers/collections.py`
  - `backend/routers/ingest.py`
  - `backend/core/vectorstore.py`
  - `backend/core/vstore_chroma.py`
  - `backend/core/vstore_mini.py`
- Pruebas:
  - `tests/test_archivos.py`
  - `tests/test_ingest.py`
  - `tests/fixtures/pdfs.py` (generadores con reportlab)

**Interfaces:**
- Consume, de T0.1: `pdf_path`, `collection_dir`, `validate_doc_id`, `get_settings`, `DocOut`, `CollectionOut`, `ConfigOut`, `IngestResponse`, `has_file`, los errores (incluido `MissingApiKeyError`) y la fixture `client`.
- Produce, en `storage.py`:
  - `save_pdf(collection: str, doc_id: str, data: bytes) -> Path`, que escribe en un archivo temporal y luego hace `os.replace`;
  - `delete_collection_files(collection: str) -> None`.
- Produce, en `vectorstore.py`:
  - `list_collections() -> list[str]`;
  - `collection_docs(collection: str) -> list[dict]`, con las claves `doc_id`, `doc_title`, `pages` (la página máxima en las metas) y `chunks`.
- Produce estos endpoints:

  | Endpoint | Respuesta |
  | --- | --- |
  | `GET /config` | `ConfigOut`; `version` sale de `APP_VERSION` |
  | `GET /collections` | `list[CollectionOut]` |
  | `GET /collections/{c}/docs` | `list[DocOut]` |
  | `GET /collections/{c}/docs/{doc_id}/file` | `FileResponse` con `application/pdf` |
  | `DELETE /collections/{c}` | Borra los vectores y la carpeta de archivos |
  | `POST /ingest` | `IngestResponse`, con `doc_ids` en el mismo orden que `docs` |

- [ ] **Paso 1: escribir las pruebas que fallan.** Usan la fixture `client` de T0.1 e importan explícitamente las fixtures de PDF (`pdf_texto`…) desde `tests/fixtures/pdfs.py`, no desde conftest.

```python
def test_ingest_guarda_y_sirve_el_pdf(client, pdf_texto):
    r = client.post("/ingest", data={"collection": "c1"}, files=[("files", ("a.pdf", pdf_texto, "application/pdf"))])
    doc_id = r.json()["doc_ids"][0]
    assert re.fullmatch(r"[0-9a-f]{16}", doc_id)
    f = client.get(f"/collections/c1/docs/{doc_id}/file")
    assert f.status_code == 200 and f.headers["content-type"] == "application/pdf" and f.content == pdf_texto
    docs = client.get("/collections/c1/docs").json()
    assert docs[0] | {"chunks": 0} == {"doc_id": doc_id, "doc_title": "a", "pages": 2, "chunks": 0, "has_file": True}

def test_pdf_sin_texto_no_indexa_ni_guarda(client, pdf_sin_texto, tmp_path):     # Foco 1
    r = client.post("/ingest", data={"collection": "c1"}, files=[("files", ("scan.pdf", pdf_sin_texto, "application/pdf"))])
    assert r.status_code == 400 and r.json()["code"] == "no_text"
    assert client.get("/collections/c1/docs").json() == []
    assert not any((tmp_path / "files").rglob("*.pdf"))

@pytest.mark.parametrize("bad", ["..%2F..%2Fetc", "ABCDEF0123456789", "123"])
def test_file_doc_id_invalido(client, bad):                                      # Foco 3
    r = client.get(f"/collections/c1/docs/{bad}/file")
    assert r.status_code in (400, 404) and r.json()["code"] in ("invalid_doc_id", "file_not_found")

def test_coleccion_maliciosa_no_escapa(client, pdf_texto, tmp_path):            # Foco 3
    client.post("/ingest", data={"collection": "../../x"}, files=[("files", ("a.pdf", pdf_texto, "application/pdf"))])
    assert all(p.resolve().is_relative_to((tmp_path / "files").resolve()) for p in tmp_path.rglob("*.pdf"))

def test_resubir_mismo_pdf_es_idempotente(client, pdf_texto):                   # Foco 5
    for _ in range(2):
        client.post("/ingest", data={"collection": "c1"}, files=[("files", ("a.pdf", pdf_texto, "application/pdf"))])
    docs = client.get("/collections/c1/docs").json()
    assert len(docs) == 1
    assert client.get("/collections").json() == [{"name": "c1", "docs": 1, "chunks": docs[0]["chunks"]}]

def test_pdf_10mb(client, pdf_10mb):                                            # Foco 5
    assert len(pdf_10mb) >= 10 * 1024 * 1024
    r = client.post("/ingest", data={"collection": "c1"}, files=[("files", ("big.pdf", pdf_10mb, "application/pdf"))])
    assert r.status_code == 200
    assert client.get(f"/collections/c1/docs/{r.json()['doc_ids'][0]}/file").content == pdf_10mb

def test_errores_de_subida(client, pdf_texto):
    assert client.post("/ingest", data={"collection": "c1"}, files=[("files", ("a.txt", b"hola", "text/plain"))]).json()["code"] == "not_pdf"
    seis = [("files", (f"{i}.pdf", pdf_texto, "application/pdf")) for i in range(6)]
    assert client.post("/ingest", data={"collection": "c1"}, files=seis).json()["code"] == "too_many_files"

def test_delete_borra_archivos(client, pdf_texto, tmp_path): ...  # después del DELETE no queda ningún .pdf bajo collection_dir("c1")
def test_doc_antiguo_sin_archivo(client, monkeypatch): ...        # un doc indexado sin archivo aparece con has_file False; /file → 404 file_not_found
def test_ingest_sin_clave_503(client, monkeypatch, pdf_texto): ... # FAKE_LLM=0 y sin OPENAI_API_KEY → 503 missing_api_key
def test_config(client): ...                                      # {"demo": False, "model": "gpt-4o-mini", "max_files": 5, "version": APP_VERSION}
```

  - **`pdf_sin_texto`:** un PDF de una página que solo contiene un rectángulo dibujado, sin texto.
  - **`pdf_10mb`:** un PDF con una página de texto, más una imagen de ruido aleatorio que no se comprime, del tamaño necesario para llegar a 10 MB o más.
- [ ] **Paso 2: correr las pruebas y confirmar que fallan.** Comando: `pytest tests/test_archivos.py tests/test_ingest.py -q`. Se espera FAIL.
- [ ] **Paso 3: implementar las interfaces de arriba.**
  - `/ingest` valida todos los archivos antes de indexar cualquiera: cantidad, tipo, vacíos y texto.
  - Guarda el archivo solo cuando el documento quedó indexado.
  - Usa upsert por `chunk_id`, para que resubir el mismo PDF no duplique.
- [ ] **Paso 4: correr toda la suite.** Comando: `pytest -q`. Se espera PASS.
- [ ] **Paso 5: commit.** Mensaje: `feat(backend): guardar y servir pdfs, colecciones y documentos`.

### T1.2 · Elegir y ubicar el pasaje citado

**Archivos:**
- Modificar: `backend/core/citas.py`
- Pruebas:
  - `tests/test_citas_pasaje.py`
  - `tests/test_citas_ubicar.py`
  - `tests/fixtures/pdf_citas.py`, un generador con reportlab de un PDF de prueba en español e inglés

**Interfaces:**
- Consume, de T0.1: `Highlight` y `Rect`.
- Produce, en `core/citas.py`:
  - `split_sentences(text: str) -> list[str]`;
  - `normalize(text: str, drop_stopwords: bool) -> list[str]`;
  - `select_quote(chunk_text: str, answer_sentence: str) -> str`;
  - `locate_quote(pdf: Path, page: int, quote: str) -> Highlight | None`, donde `page` empieza en 1.

  Las firmas de los stubs de T0.1 no cambian.
- Algoritmo: el de [Elegir el pasaje](../specs/2026-11-26-interfaz-citas-analisis-design.md#elegir-el-pasaje) y [Ubicar el pasaje](../specs/2026-11-26-interfaz-citas-analisis-design.md#ubicar-el-pasaje-en-la-página), con estos valores:
  - mínimo de 12 palabras, máximo de 2 oraciones y de 400 caracteres;
  - `SequenceMatcher` con un umbral de al menos 0,8;
  - dos palabras están en la misma línea si su `top` difiere en menos de 3 puntos.
- Normalización:
  - además de lo que pide el diseño, une las palabras cortadas por un guion al final de línea (`regis-` + `tros` → `registros`) antes de comparar;
  - descompone las ligaduras con NFKD, por ejemplo `ﬁ` → `fi`.

- [ ] **Paso 1: escribir las pruebas que fallan.** La fixture `pdf_citas` se importa explícitamente desde `tests/fixtures/pdf_citas.py`; esta tarea no toca `tests/conftest.py`.

```python
def test_split_sentences():
    assert split_sentences("Uno. ¿Dos? ¡Tres! Cuatro.\nCinco") == ["Uno.", "¿Dos?", "¡Tres!", "Cuatro.", "Cinco"]

def test_select_quote_es():
    chunk = "La empresa opera en tres regiones. Todos los respaldos se cifran antes de salir del servidor de origen. El comité se reúne cada mes."
    assert select_quote(chunk, "La política exige cifrar los respaldos [1].").startswith("Todos los respaldos se cifran")

def test_select_quote_en(): ...  # equivalente en inglés, con stopwords en inglés

def test_select_quote_corta_suma_la_siguiente():
    chunk = "Respaldos cifrados. Esto aplica a todos los servidores de la red interna y externa de la compañía. Fin."
    q = select_quote(chunk, "Los respaldos van cifrados [1].")
    assert q == "Respaldos cifrados. Esto aplica a todos los servidores de la red interna y externa de la compañía."

def test_select_quote_tope_400():
    assert len(select_quote("a " * 50 + ". " + "palabra " * 200 + ".", "palabra [1]")) <= 400

def test_select_quote_sin_solapamiento_usa_la_primera():
    assert select_quote("Primera oración. Segunda oración.", "xyz [1]") == "Primera oración."

def test_locate_exacto(pdf_citas):
    h = locate_quote(pdf_citas, 1, "Todos los respaldos se cifran antes de salir del servidor de origen.")
    assert h and h.page_width == pytest.approx(595.28, abs=1) and len(h.rects) == 1
    assert 0 <= h.rects[0].x0 < h.rects[0].x1 <= h.page_width

def test_locate_salto_de_linea_y_guion(pdf_citas):                              # Foco 4
    # en el PDF la frase está partida en dos líneas, con «regis-» al final de la primera
    h = locate_quote(pdf_citas, 2, "Los registros de temperatura se conservan durante cinco años.")
    assert h is not None and len(h.rects) == 2 and h.rects[0].top < h.rects[1].top

def test_locate_aproximado(pdf_citas):
    assert locate_quote(pdf_citas, 1, "Todos los respaldos se cifran antes de salir del servidor origen") is not None

def test_locate_no_encontrado(pdf_citas):
    assert locate_quote(pdf_citas, 1, "Texto que no está en ninguna página del documento de prueba") is None
```

- [ ] **Paso 2: correr las pruebas y confirmar que fallan.** Comando: `pytest tests/test_citas_pasaje.py tests/test_citas_ubicar.py -q`. Se espera FAIL contra los stubs.
- [ ] **Paso 3: implementar.** Las listas de palabras vacías, cortas, en español y en inglés, van como constantes del módulo.
- [ ] **Paso 4: correr las pruebas y confirmar que pasan.** Comando: `pytest -q`. Se espera PASS.
- [ ] **Paso 5: commit.** Mensaje: `feat(backend): elegir y ubicar el pasaje citado`.

### T1.3 · Marcadores `[n]` y respuesta con `citations`

**Archivos:**
- Crear: `backend/core/marcadores.py`
- Modificar:
  - `backend/core/orchestrator.py`, con la evidencia numerada y el reintento por marcadores
  - `backend/core/rag.py`, con la nueva instrucción `SYS_ANSWER`
  - `backend/core/llm.py`, solo con las respuestas FAKE con marcadores (settings y `MissingApiKeyError` ya vienen de T0.1)
  - `backend/routers/chat.py`
  - `tests/conftest.py`
  - las 5 pruebas existentes
- Pruebas: `tests/test_marcadores.py`, `tests/test_chat_citas.py`.

**Interfaces:**
- Consume:
  - de T0.1: `ChatRequest`, `ChatResponse`, `Citation`, `ChunkUsed`, `pdf_path`, `MissingApiKeyError` y `get_settings`;
  - de `core/citas`, las firmas de T0.1: `select_quote` y `locate_quote`. Las pruebas las sustituyen con monkeypatch, así que no esperan a T1.2.
- Produce, en `core/marcadores.py`:
  - `process_markers(answer: str, n_evidence: int) -> tuple[str, list[int]]`. Devuelve el texto con los marcadores renumerados 1…k y la lista de índices de evidencia (base 1) en el orden nuevo.
  - `sentence_with_marker(answer: str, n: int) -> str`.
- Produce, en `orchestrator.py`: `_format_evidence(evidence) -> str`, con líneas `[i] (Título, pág p) texto`, y `run_chat(...)`, que devuelve además `evidence: list[dict]`, en el mismo orden con que se numeró.
- Produce, en `llm.py`: en modo FAKE, `chat()` devuelve `"Respuesta de prueba [1]."` si hay evidencia en el mensaje. La comprobación de la clave (`MissingApiKeyError`) ya la deja T0.1.
- Produce: `POST /chat` con `ChatRequest` y `ChatResponse`. `chunks_used` suma `doc_id` y `chunk_id`. `metrics.citations_missing` vale `true` cuando, tras reintentar, sigue sin haber marcadores.

- [ ] **Paso 1: escribir las pruebas que fallan**

```python
def test_marcador_inexistente_se_elimina_y_renumera():                          # Foco 2
    txt, idx = process_markers("Cifran [3] y revisan [7] cada trimestre [1].", n_evidence=3)
    assert txt == "Cifran [1] y revisan cada trimestre [2]." and idx == [3, 1]

def test_marcador_repetido_conserva_numero():
    assert process_markers("A [2]. B [2]. C [1].", 2) == ("A [1]. B [1]. C [2].", [2, 1])

def test_marcadores_agrupados():
    assert process_markers("A [1][3].", 3) == ("A [1][2].", [1, 3])

def test_sin_marcadores():
    assert process_markers("Sin citas.", 3) == ("Sin citas.", [])

def test_sentence_with_marker():
    assert sentence_with_marker("Uno [1]. Dos [2].", 2) == "Dos [2]."

def test_chat_devuelve_citations(client, monkeypatch, retrieve_ok):
    monkeypatch.setattr("backend.routers.chat.select_quote", lambda c, s: "pasaje")
    monkeypatch.setattr("backend.routers.chat.locate_quote", lambda p, pg, q: None)
    r = client.post("/chat", json={"collection": "c1", "question": "¿Qué dice?"}).json()
    assert "[1]" in r["answer"] and r["citations"][0]["n"] == 1
    assert r["citations"][0]["quote"] == "pasaje" and r["citations"][0]["highlight"] is None
    assert {"doc", "doc_id", "page", "chunk_id", "score"} <= set(r["chunks_used"][0])

def test_reintento_y_citations_missing(client, monkeypatch, retrieve_ok): ...  # el LLM falso nunca pone [n] → 2 llamadas; citations == []; metrics.citations_missing is True
def test_abstencion_sin_chips(client, monkeypatch, retrieve_bad): ...          # abstained True; citations == []; no reintenta
def test_highlight_null_si_no_hay_archivo(client, monkeypatch, retrieve_ok): ... # has_file False → locate_quote no se llama y highlight None
def test_chat_sin_clave_503(client, monkeypatch): ...                          # FAKE_LLM=0 y sin clave → 503 missing_api_key
def test_pregunta_vacia_400(client): ...                                       # 400 empty_question
```

  En `conftest.py`, `llm_always_cites` pasa a devolver `"Según la evidencia [1]."`. `retrieve_ok` añade `doc_id` y `chunk_id` a las metas.
- [ ] **Paso 2: correr las pruebas y confirmar que fallan.** Comando: `pytest tests/test_marcadores.py tests/test_chat_citas.py -q`. Se espera FAIL.
- [ ] **Paso 3: implementar.**
  - La instrucción del modelo pide citar con `[n]` después de cada afirmación, solo con números existentes, e incluye un ejemplo de una línea.
  - El reintento se dispara cuando `process_markers` devuelve una lista vacía y la respuesta no es una abstención. Reemplaza al reintento por `"(Doc:"` en `orchestrator.py` y en el router.
  - `routers/chat.py` arma cada `Citation` con `select_quote(evidencia.text, sentence_with_marker(answer, n))`.
  - Llama a `locate_quote(pdf_path(c, doc_id), page, quote)` solo si `has_file`.
- [ ] **Paso 4: correr toda la suite.** Comando: `pytest -q`. Se espera PASS, con las 5 pruebas existentes adaptadas a `citations`.
- [ ] **Paso 5: commit.** Mensaje: `feat(backend): marcadores [n] y citas estructuradas`.

---

## Lote 2 · Interfaz: datos, estructura y chat

Los componentes de este lote son **de presentación**: reciben datos y callbacks por props y no llaman a la API. T4.1 los conecta con los hooks.

### T2.1 · Cliente de la API y hooks

**Archivos:**
- Crear: `frontend/lib/api/client.ts`, `frontend/lib/api/hooks.ts`
- Pruebas: `frontend/lib/api/client.test.ts`, `frontend/lib/api/hooks.test.tsx`

**Interfaces:**
- Consume, de T0.2: `lib/api/types.ts` (incluido `ChatMessage`) y `lib/api/errores.ts` (`ApiError`).
- Produce, en `client.ts`, estas funciones. Todas usan la base `/api`, y cuando la respuesta no es OK lanzan `ApiError` con `code`, sacado del cuerpo o, si falta, `"network"`.
  - `getConfig(): Promise<Config>`
  - `getCollections(): Promise<Collection[]>`
  - `getDocs(c: string): Promise<Doc[]>`
  - `fileUrl(c: string, docId: string): string`
  - `ingest(c: string, files: File[], onProgress?: (pct: number) => void): Promise<IngestResponse>`, con XHR para tener progreso
  - `chat(req: ChatRequest): Promise<ChatResponse>`
  - `deleteCollection(c: string): Promise<void>`
- Produce, en `hooks.ts`:
  - `useConfig()`, `useCollections()`, `useDocs(c)`, con TanStack Query;
  - `useIngest(c)`, que invalida `docs` y `collections` al terminar;
  - `useChat(c)`, que devuelve `{messages: ChatMessage[], send(q: string, suggestionId?: string), retry(), pending: boolean, error: ApiError | null}`.
- El historial (`ChatMessage[]`, tipo de T0.2) vive en la memoria del navegador.

- [ ] **Paso 1: escribir las pruebas que fallan.** Usan `fetch` simulado con `vi.fn`.

```ts
test("ApiError lleva el code del cuerpo", async () => {
  mockFetch(503, { code: "missing_api_key", message: "x" });
  await expect(chat({ question: "q", collection: "c" })).rejects.toMatchObject({ status: 503, code: "missing_api_key" });
});
test("fileUrl codifica la colección", () => expect(fileUrl("mi col/../x", "0123456789abcdef")).toBe("/api/collections/mi%20col%2F..%2Fx/docs/0123456789abcdef/file"));
test("useChat agrega pregunta y respuesta, y retry reenvía la última", async () => { /* renderHook con QueryClientProvider */ });
test("useChat envía suggestion_id cuando se pasa", async () => { /* el cuerpo del fetch incluye suggestion_id */ });
```

- [ ] **Paso 2: correr las pruebas y confirmar que fallan.** Comando: `cd frontend && npm test -- --run lib/api`. Se espera FAIL.
- [ ] **Paso 3: implementar las firmas de arriba.**
- [ ] **Paso 4: correr las pruebas y confirmar que pasan.** Comando: `npm test -- --run`. Se espera PASS.
- [ ] **Paso 5: commit.** Mensaje: `feat(frontend): cliente api y hooks`.

### T2.2 · Barra superior, fuentes y subida

**Archivos:**
- Crear:
  - `frontend/components/estructura/AppHeader.tsx`
  - `CollectionSwitcher.tsx`, `ThemeToggle.tsx`, `DemoBadge.tsx`, en la misma carpeta
  - `frontend/components/fuentes/SourcesSidebar.tsx`, `UploadDropzone.tsx`
- Pruebas: `frontend/components/estructura/estructura.test.tsx`, `frontend/components/fuentes/fuentes.test.tsx`

**Interfaces:**
- Consume: `types.ts`, `textos.ts` y los componentes comunes de T0.2.
- Produce los componentes:
  - `AppHeader({collections: Collection[], current: string | null, demo: boolean, activeTab: "chat" | "analisis", onSelectCollection(name), onNewCollection()})`. La pestaña Análisis enlaza a `/c/[c]/analisis`; en F1 esa ruta todavía no existe y queda como enlace.
  - `CollectionSwitcher({collections, current, onSelect, onNew})`
  - `ThemeToggle()`, con claro, oscuro y sistema, usando `useTheme`
  - `DemoBadge()`
  - `SourcesSidebar({docs: Doc[], openDocId?: string, uploads: UploadItem[], demo: boolean, onUpload(files: File[]), onOpenDoc(docId)})`
  - `UploadDropzone({disabled: boolean, maxFiles: number, onFiles(files: File[]), onReject(code: "not_pdf" | "too_many_files")})`
- Produce el tipo `UploadItem = {name: string, pct: number, status: "subiendo" | "indexando" | "listo" | "error", errorCode?: string}`.

- [ ] **Paso 1: escribir las pruebas que fallan**

```tsx
test("UploadDropzone rechaza no-PDF y más de 5 antes de enviar", async () => {
  const onFiles = vi.fn(), onReject = vi.fn();
  render(<UploadDropzone disabled={false} maxFiles={5} onFiles={onFiles} onReject={onReject} />);
  await userEvent.upload(screen.getByLabelText(textos.subida.elegir), [new File(["x"], "a.txt", { type: "text/plain" })]);
  expect(onReject).toHaveBeenCalledWith("not_pdf"); expect(onFiles).not.toHaveBeenCalled();
  // seis PDFs → onReject("too_many_files")
});
test("SourcesSidebar en demo deshabilita la subida y muestra la nota", () => { /* input disabled + textos.demo.subidaDeshabilitada visible (P18) */ });
test("SourcesSidebar muestra el error de cada archivo junto al archivo", () => { /* uploads con errorCode "no_text" → textos.errores.no_text dentro del ítem (P3) */ });
test("SourcesSidebar marca el documento abierto con aria-current", () => { /* … */ });
test("DemoBadge dice «Modo demo · sin costo»", () => { /* … */ });
test("controles táctiles con clase de 44px mínimo", () => { /* los botones de AppHeader tienen min-h-11 min-w-11 */ });
```

- [ ] **Paso 2: correr las pruebas y confirmar que fallan.** Comando: `npm test -- --run components/estructura components/fuentes`. Se espera FAIL.
- [ ] **Paso 3: implementar.** El aspecto sigue los bocetos aprobados: [Bocetos aprobados](../specs/2026-11-26-interfaz-citas-analisis-design.md#bocetos-aprobados) y `../specs/assets/2026-11-26-interfaz/`.
- [ ] **Paso 4: correr las pruebas y confirmar que pasan.** Comando: `npm test -- --run`. Se espera PASS.
- [ ] **Paso 5: commit.** Mensaje: `feat(frontend): barra superior, fuentes y subida`.

### T2.3 · Chat con chips de cita

**Archivos:**
- Crear:
  - `frontend/lib/marcadores.ts`
  - en `frontend/components/chat/`: `ChatThread.tsx`, `AnswerBlock.tsx`, `CitationChip.tsx`, `SuggestedQuestions.tsx`, `Composer.tsx`
- Pruebas: `frontend/lib/marcadores.test.ts`, `frontend/components/chat/chat.test.tsx`

**Interfaces:**
- Consume, de T0.2: `types.ts` (incluido `ChatMessage`), `lib/api/errores.ts` (`ApiError`), `textos.ts` y los comunes. No define tipos propios de mensaje.
- Produce, en `lib/marcadores.ts`: `splitMarkers(answer: string): Array<{type: "text", value: string} | {type: "cite", n: number}>`.
- Produce los componentes:
  - `ChatThread({messages, pending: boolean, docsCount: number, error: ApiError | null, demo: boolean, activeCite?: number, onRetry(), onCite(c: Citation, el: HTMLElement)})`
  - `AnswerBlock({response: ChatResponse, activeCite?: number, onCite})`
  - `CitationChip({citation: Citation, active: boolean, onClick(el: HTMLElement)})`
  - `SuggestedQuestions({questions: Array<{id?: string, text: string}>, onPick(q)})`
  - `Composer({disabled: boolean, onSend(text: string)})`
- Pantallas que cubre este lote:

  | Pantalla | Qué se ve |
  | --- | --- |
  | P4 | Preguntas sugeridas |
  | P5 | Esqueleto y `textos.chat.buscando(docsCount)` |
  | P6 | Chips y fuentes al pie |
  | P7 | Abstención sin chips |
  | P8 | `ErrorBanner` con Reintentar; con `missing_api_key`, las instrucciones para `.env` |

  Si `intent === "demo_free_question"`, se muestra `textos.demo.preguntaLibre`.

- [ ] **Paso 1: escribir las pruebas que fallan**

```ts
test("splitMarkers", () => expect(splitMarkers("A [1] y B [2][3].")).toEqual([
  { type: "text", value: "A " }, { type: "cite", n: 1 }, { type: "text", value: " y B " },
  { type: "cite", n: 2 }, { type: "cite", n: 3 }, { type: "text", value: "." }]));
test("splitMarkers ignora [n] sin cita correspondiente al renderizar", () => { /* AnswerBlock con citations [1] y texto con [4] → solo 1 chip */ });
```
```tsx
test("CitationChip: aria-label, tooltip y clic", async () => {
  render(<CitationChip citation={cita(2, "Política de datos", 4)} active={false} onClick={onClick} />);
  const b = screen.getByRole("button", { name: "Cita 2: Política de datos, página 4" });
  await userEvent.hover(b); expect(await screen.findByText(/extracto/)).toBeVisible();
  await userEvent.click(b); expect(onClick).toHaveBeenCalledWith(b);
});
test("Composer: Enter envía, Shift+Enter salta línea, disabled bloquea", async () => { /* … */ });
test("ChatThread tiene región aria-live=polite", () => { /* … */ });
test("abstención sin chips (P7)", () => { /* abstained true → 0 botones «Cita» */ });
test("error missing_api_key explica .env (P8)", () => { /* textos.errores.missing_api_key visible y botón Reintentar */ });
test("respondiendo muestra «Buscando en 3 documentos…» (P5)", () => { /* … */ });
```

- [ ] **Paso 2: correr las pruebas y confirmar que fallan.** Comando: `npm test -- --run lib/marcadores components/chat`. Se espera FAIL.
- [ ] **Paso 3: implementar.**
  - El chip activo usa `--hl-soft` y `--hl-ink`.
  - El desplazamiento automático se detiene si el usuario subió en el hilo.
  - La animación usa `motion-safe:`.
- [ ] **Paso 4: correr las pruebas y confirmar que pasan.** Comando: `npm test -- --run`. Se espera PASS.
- [ ] **Paso 5: commit.** Mensaje: `feat(frontend): chat con chips de cita`.

---

## Lote 3 · Visor y modo demo

### T3.1 · Visor de PDF con resaltado

**Archivos:**
- Crear:
  - `frontend/lib/highlight.ts`
  - en `frontend/components/visor/`: `PdfViewer.tsx`, `HighlightLayer.tsx`, `CitedNote.tsx`
- Pruebas: `frontend/lib/highlight.test.ts`, `frontend/components/visor/visor.test.tsx`
- Modificar: `frontend/package.json`, para añadir `react-pdf` y configurar el worker de PDF.js

**Interfaces:**
- Consume: `Highlight`, `Rect`, `Citation`, `textos.ts` y comunes.
- Produce, en `lib/highlight.ts`: `scaleRects(h: Highlight, renderedWidth: number): Array<{left: number, top: number, width: number, height: number}>`, en px.
- Produce los componentes:
  - `PdfViewer({fileUrl: string | null, page: number, citation?: Citation, hasFile: boolean, onPageChange(p), onClose(), onReupload()})`
  - `HighlightLayer({highlight: Highlight, renderedWidth: number})`
  - `CitedNote({n: number, quote: string})`
- Estados:

  | Pantalla | Cuándo | Qué se ve |
  | --- | --- | --- |
  | P10 | La página está cargando | Un `Skeleton` con la proporción `page_height / page_width`, o A4 si no hay datos, para no causar saltos |
  | P11 | Hay resaltado | El resaltado y `CitedNote` |
  | P12 | `citation.highlight === null` y `hasFile` | El aviso «No pude marcar el pasaje exacto; está en esta página.» |
  | P13 | `!hasFile` | La explicación y el botón para volver a subir |

  Al abrir, el foco va al contenedor de la página (`tabIndex=-1`). Escape llama a `onClose`.

- [ ] **Paso 1: escribir las pruebas que fallan**

```ts
test("scaleRects escala de puntos PDF a px", () => {
  const h = { page_width: 595, page_height: 842, rects: [{ x0: 59.5, top: 84.2, x1: 297.5, bottom: 168.4 }] };
  expect(scaleRects(h, 1190)).toEqual([{ left: 119, top: 168.4, width: 476, height: 168.4 }]);
});
test("scaleRects con rects vacíos devuelve []", () => { /* … */ });
```
```tsx
test("P12: highlight null muestra el aviso", () => { /* react-pdf simulado; texto exacto visible */ });
test("P13: sin archivo ofrece volver a subir", async () => { /* clic → onReupload */ });
test("Escape llama a onClose", async () => { /* … */ });
test("HighlightLayer usa mix-blend-multiply y var(--hl)", () => { /* … */ });
test("CitedNote muestra «Citado en la respuesta [2]»", () => { /* … */ });
```

- [ ] **Paso 2: correr las pruebas y confirmar que fallan.** Comando: `npm test -- --run lib/highlight components/visor`. Se espera FAIL.
- [ ] **Paso 3: implementar.**
  - El PDF siempre se ve claro, también en tema oscuro (D10).
  - La barra tiene título, página n/N, anterior, siguiente, zoom y cerrar, todos con `aria-label`.
  - Al hacer zoom, `HighlightLayer` se vuelve a escalar con el ancho dibujado, que se mide con `ResizeObserver`.
- [ ] **Paso 4: correr las pruebas y confirmar que pasan.** Comando: `npm test -- --run && npm run build`. Se espera PASS.
- [ ] **Paso 5: commit.** Mensaje: `feat(frontend): visor de pdf con resaltado`.

### T3.2 · Modo demo en el backend

**Archivos:**
- Crear: `backend/demo.py`
- Modificar:
  - `backend/main.py`, para cargar la demo en `lifespan` si `demo_mode`
  - `backend/core/llm.py`, con la guarda `LlmDisabledError`
  - `backend/routers/chat.py`, con `suggestion_id`
  - `backend/routers/collections.py`, con 403 en `DELETE` y `/file` servido desde `demo/files`
  - `backend/routers/ingest.py`, con 403
- Pruebas: `tests/test_demo.py`, con `tests/fixtures/demo_min/`, una demo mínima propia de la prueba que no depende de `demo/`

**Interfaces:**
- Consume:
  - de T0.1: `DemoCollectionFile`, `DemoChatFile`, `LlmDisabledError`, `DemoReadOnlyError` y `get_settings`;
  - de T0.1: `pdf_path`;
  - de T1.3: el `/chat` con citas.
- Produce, en `backend/demo.py`:
  - `DEMO_DIR: Path`, que por defecto es `<repo>/demo` y se cambia con `DEMO_DIR`;
  - `load_demo(dir: Path) -> None`, que hace upsert de `collection.json` en el vector store usando sus embeddings, sin llamar a `embed`;
  - `demo_answer(suggestion_id: str | None) -> ChatResponse | None`.
- Produce este comportamiento con `DEMO_MODE=1`:
  - `GET /config` devuelve `demo: true`;
  - `/chat` con un `suggestion_id` conocido devuelve el JSON guardado;
  - `/chat` sin `suggestion_id`, o con uno desconocido, devuelve `ChatResponse(answer="", intent="demo_free_question", abstained=True, citations=[], chunks_used=[], metrics={})`;
  - `/ingest` y `DELETE` responden 403 `demo_read_only`;
  - `llm.embed` y `llm.chat` lanzan `LlmDisabledError` antes de crear el cliente de OpenAI.

- [ ] **Paso 1: escribir las pruebas que fallan.** `pdf_texto` se importa explícitamente desde `tests/fixtures/pdfs.py`; `demo_client` se define en `tests/test_demo.py`.

```python
def test_demo_no_llama_a_openai(demo_client, monkeypatch):
    monkeypatch.setattr("openai.OpenAI", lambda *a, **k: pytest.fail("OpenAI instanciado en demo"))
    assert demo_client.get("/config").json()["demo"] is True
    r = demo_client.post("/chat", json={"collection": "demo", "question": "x", "suggestion_id": "s1"}).json()
    assert r["citations"] and r["citations"][0]["n"] == 1
    assert demo_client.post("/chat", json={"collection": "demo", "question": "libre"}).json()["intent"] == "demo_free_question"

def test_llm_lanza_en_demo(monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "1"); get_settings.cache_clear()
    with pytest.raises(LlmDisabledError): llm.chat("s", "u")
    with pytest.raises(LlmDisabledError): llm.embed(["x"])

def test_demo_es_solo_lectura(demo_client, pdf_texto):
    assert demo_client.post("/ingest", data={"collection": "demo"}, files=[("files", ("a.pdf", pdf_texto, "application/pdf"))]).json()["code"] == "demo_read_only"
    assert demo_client.delete("/collections/demo").status_code == 403

def test_demo_lista_docs_y_sirve_archivos(demo_client): ...  # docs con has_file True; /file → 200 application/pdf
```

- [ ] **Paso 2: correr las pruebas y confirmar que fallan.** Comando: `pytest tests/test_demo.py -q`. Se espera FAIL.
- [ ] **Paso 3: implementar las interfaces de arriba.** Si `DEMO_MODE=1` y falta `demo/`, el backend arranca igual y lo registra en el log; `/collections` devuelve `[]`.
- [ ] **Paso 4: correr toda la suite.** Comando: `pytest -q`. Se espera PASS.
- [ ] **Paso 5: commit.** Mensaje: `feat(backend): modo demo sin llamadas a openai`.

### T3.3 · Contenido de la demo y prueba de contrato

**Archivos:**
- Crear:
  - `scripts/demo/generar_pdfs.py`, `scripts/demo/capturar.py`, `scripts/demo/README.md`
  - `demo/fuentes/informe-anual-2025.md`, `politica-de-datos.md`, `manual-de-operacion.md`
  - `demo/files/*.pdf`, generados
  - `demo/collection.json`, `demo/chat/s1.json` … `s4.json`, generados con `FAKE_LLM=1`
- Pruebas: `tests/test_demo_contrato.py`, `frontend/lib/api/contrato.test.ts`

**Interfaces:**
- Consume:
  - de T0.1: `DemoCollectionFile`, `DemoChatFile` y `ChatResponse`;
  - de T1.1, T1.2 y T1.3: los endpoints reales, que `capturar.py` usa contra un backend levantado con `TestClient`;
  - de T0.2: `lib/api/types.ts`.
- Produce: los archivos de `demo/` con los formatos `DemoCollectionFile` y `DemoChatFile` de T0.1, que lee `load_demo` de T3.2. Las 4 preguntas coinciden literalmente con `textos.demo.sugeridas` de T0.2.
- Contenido:
  - **Empresa:** Ventisca Logística, ficticia, de cadena de frío.
  - **Documentos:** 3, de 3 a 6 páginas cada uno, todos con el pie «Documento ficticio para demostración».
  - **El manual** incluye una frase partida en dos líneas, para lucir el resaltado multilínea.
  - **Preguntas sugeridas:**

    | `suggestion_id` | Pregunta |
    | --- | --- |
    | `s1` | ¿Qué temperatura deben mantener los envíos refrigerados? |
    | `s2` | ¿Cuánto tiempo se guardan los registros de temperatura? |
    | `s3` | ¿Cómo cambiaron los ingresos en 2025? |
    | `s4` | ¿Qué se hace si se corta la cadena de frío durante un traslado? |

- Uso de los scripts:
  - `generar_pdfs.py`: `python scripts/demo/generar_pdfs.py`, que pasa de `demo/fuentes/*.md` a `demo/files/*.pdf` con reportlab.
  - `capturar.py`: `python scripts/demo/capturar.py [--real]`. Sin `--real` exige `FAKE_LLM=1`. Con `--real` exige `OPENAI_API_KEY` en `.env` y nunca la imprime.
  - Ambos son deterministas: con la misma entrada, el mismo resultado.

- [ ] **Paso 1: escribir las pruebas que fallan**

```python
def test_collection_json_valida():
    data = DemoCollectionFile.model_validate_json(Path("demo/collection.json").read_text("utf-8"))
    assert len(data.docs) == 3 and all(d.has_file for d in data.docs)
    assert all((Path("demo/files") / f"{d.doc_id}.pdf").exists() for d in data.docs)

@pytest.mark.parametrize("sid", ["s1", "s2", "s3", "s4"])
def test_chat_json_valida(sid):
    f = DemoChatFile.model_validate_json(Path(f"demo/chat/{sid}.json").read_text("utf-8"))
    assert f.suggestion_id == sid and f.response.citations
    assert any(c.highlight is not None for c in f.response.citations)

def test_sin_nombres_de_terceros():
    txt = " ".join(p.read_text("utf-8") for p in Path("demo/fuentes").glob("*.md")).lower()
    assert "ventisca" in txt and "documento ficticio para demostración" in txt
```
```ts
// frontend/lib/api/contrato.test.ts: lee ../demo/chat/*.json y comprueba campo a campo contra un validador de forma escrito con los tipos de types.ts
test.each(["s1","s2","s3","s4"])("demo/chat/%s.json cumple ChatResponse", (sid) => { expect(isChatResponse(load(sid).response)).toBe(true); });
```

- [ ] **Paso 2: correr las pruebas y confirmar que fallan.** Comando: `pytest tests/test_demo_contrato.py -q`. Se espera FAIL porque todavía no existe `demo/`.
- [ ] **Paso 3: escribir las fuentes y los scripts, y luego generar.** Comandos: `python scripts/demo/generar_pdfs.py && FAKE_LLM=1 python scripts/demo/capturar.py`.
- [ ] **Paso 4: verificar.** Comandos: `pytest -q && cd frontend && npm test -- --run`. Se espera PASS.
- [ ] **Paso 5: commit.** Mensaje: `feat(demo): contenido ficticio y prueba de contrato`.

---

## Lote 4 · Integración y limpieza

### T4.1 · Espacio de trabajo integrado

**Archivos:**
- Crear:
  - `frontend/app/page.tsx`
  - `frontend/app/c/[coleccion]/page.tsx`
  - `frontend/components/workspace/Workspace.tsx`, `MobileTabs.tsx`
  - `frontend/lib/useCitaUrl.ts`
- Pruebas: `frontend/lib/useCitaUrl.test.tsx`, `frontend/components/workspace/workspace.test.tsx`

**Interfaces:**
- Consume:
  - los hooks de T2.1;
  - los componentes de T2.2, T2.3 y T3.1;
  - `textos.chat.preguntasDesdeTitulos` y `textos.demo.sugeridas` de T0.2.
- Produce: `useCitaUrl(): {doc?: string, page?: number, cita?: number, open(c: Citation): void, close(): void}`.
  - `open` hace `router.push` con `?doc=&page=&cita=`, así Atrás cierra el visor.
  - `close` vuelve a la URL sin los parámetros.
- Produce:
  - `/`: redirige a la última colección, guardada en `localStorage` con la clave `docsense:ultima`, o muestra P1 si no hay colecciones;
  - `/c/[coleccion]`: el `Workspace`.
- Layout según [Viewports](../specs/2026-11-26-interfaz-citas-analisis-design.md#viewports):

  | Ancho | Distribución |
  | --- | --- |
  | 1280 px o más | Tres columnas |
  | 768 a 1279 px | Fuentes plegables y visor en un `Sheet` lateral sobre el chat |
  | Menos de 768 px | `MobileTabs`, con Chat y Fuente; tocar una cita cambia a Fuente y Atrás vuelve a Chat |

  - En demo, las preguntas sugeridas son las 4 de `textos.demo.sugeridas`, y cada una envía su `id` como `suggestion_id`.
  - Al cerrar el visor, el foco vuelve al `CitationChip` que lo abrió.

- [ ] **Paso 1: escribir las pruebas que fallan**

```tsx
test("abrir una cita pone doc, page y cita en la URL; Atrás la cierra", async () => { /* router de prueba de next/navigation simulado */ });
test("Escape cierra el visor y devuelve el foco al chip", async () => { /* … */ });
test("sin colecciones muestra P1 con la zona de subida", () => { /* … */ });
test("mientras indexa, el Composer está deshabilitado con «Indexando N documentos…» (P2)", () => { /* … */ });
test("en móvil, tocar una cita cambia a la pestaña Fuente", () => { /* matchMedia simulado a 390px */ });
```

- [ ] **Paso 2: correr las pruebas y confirmar que fallan.** Comando: `npm test -- --run components/workspace lib/useCitaUrl`. Se espera FAIL.
- [ ] **Paso 3: implementar.**
- [ ] **Paso 4: verificar.**
  - Comandos: `npm test -- --run && npm run build`. Se espera PASS.
  - **Verificación manual del reenvío (Foco 5):** con `docker compose up` o con backend y frontend locales, subir 5 PDFs de 10 MB por la interfaz.
    - Se espera 200 y los 5 documentos listados.
    - Si el reenvío `/api` corta la subida, cambiar solo `ingest()` para que vaya directo a `NEXT_PUBLIC_BACKEND_URL`, que ya admite CORS gracias a `CORS_ORIGINS`, y anotarlo en la entrega.
- [ ] **Paso 5: commit.** Mensaje: `feat(frontend): espacio de trabajo integrado con citas enlazables`.

### T4.2 · Quitar Streamlit y actualizar Docker

**Archivos:**
- Borrar: `frontend/app.py`, `frontend/requirements.txt`
- Reemplazar: `frontend/Dockerfile`, multietapa: `npm ci` → `next build` → `node server.js` en standalone, por el puerto 3000, con usuario no root
- Modificar:
  - `docker-compose.yml`: servicio `frontend` en el puerto 3000 con `BACKEND_URL=http://backend:8000`; volumen `data` montado en `/app/data` del backend; `DEMO_MODE` y `CORS_ORIGINS` tomados de `.env`
  - `backend/Dockerfile`: copia `demo/` y define `DATA_DIR=/app/data`
  - `.dockerignore`, con `node_modules` y `.next`
- Pruebas: `tests/test_repo_limpio.py`

**Interfaces:**
- Consume: `next.config.ts` con standalone, de T0.2.
- Produce: `docker compose up --build`, que sirve la interfaz en `http://localhost:3000`.

- [ ] **Paso 1: escribir la prueba que falla**

```python
def test_sin_streamlit():
    hits = [p for p in Path(".").rglob("*") if p.is_file() and ".git" not in p.parts and "node_modules" not in p.parts
            and p.suffix in {".py", ".txt", ".yml", ".yaml", ".toml", ".md"} and "streamlit" in p.read_text("utf-8", "ignore").lower()]
    assert [h for h in hits if "docs" not in h.parts] == []
```

- [ ] **Paso 2: correr la prueba y confirmar que falla.** Comando: `pytest tests/test_repo_limpio.py -q`. Se espera FAIL.
- [ ] **Paso 3: borrar, reemplazar y modificar los archivos de arriba.**
- [ ] **Paso 4: verificar.** Comandos: `pytest -q && docker compose build`. Se espera PASS y un build correcto. Con `DEMO_MODE=1 docker compose up`, `http://localhost:3000` muestra la demo.
- [ ] **Paso 5: commit.** Mensaje: `chore: quitar streamlit y servir next en docker`.

---

## Lote 5 · Pruebas de interfaz

### T5.1 · Playwright, axe y capturas de referencia

**Archivos:**
- Crear:
  - `frontend/playwright.config.ts`
  - `frontend/e2e/flujo-cita.spec.ts`, `estados.spec.ts`, `teclado.spec.ts`, `accesibilidad.spec.ts`
  - `frontend/e2e/fixtures/interceptar.ts`
  - `frontend/e2e/__screenshots__/`, con las capturas aprobadas
- Modificar:
  - `.github/workflows/ci.yml`, con el job `e2e`: levanta el backend con `DEMO_MODE=1` y el frontend con `npm run build && npm start`, y corre Playwright con Chromium fijo
  - `frontend/package.json`, con `@playwright/test` y `@axe-core/playwright`

**Interfaces:**
- Consume: todo lo anterior, sobre la demo.
- Produce:
  - **Proyectos de Playwright:** los 3 viewports (1440 × 900, 1024 × 768 y 390 × 844) por los 2 temas (`colorScheme`), es decir, 6.
  - **Umbral de diferencia:** `maxDiffPixelRatio: 0.01`.

- [ ] **Paso 1: escribir las pruebas**
  - `flujo-cita`: elegir la sugerida `s1`, hacer clic en el chip 1 y esperar:
    - que la URL contenga `doc=`, `page=` y `cita=1`;
    - que el visor muestre la página citada;
    - que haya al menos un rectángulo de `HighlightLayer` visible;
    - que esté el `CitedNote`.
  - `estados`: P1 a P13 y P18, con una captura por estado. Los estados que la demo no produce se obtienen con `interceptar.ts`:

    | Pantalla | Cómo se intercepta |
    | --- | --- |
    | P1 | `/api/collections` responde `[]` |
    | P2 | `/api/ingest` queda colgado |
    | P3 | 400 `no_text` |
    | P5 | `/api/chat` con demora |
    | P7 | abstención |
    | P8 | 503 `missing_api_key` |
    | P10 | el PDF con demora |
    | P12 | `highlight: null` |
    | P13 | `has_file: false` |

  - `teclado`: Tab hasta el chip y Enter abren el visor con el foco en la página; Escape lo cierra y devuelve el foco al chip.
  - `accesibilidad`: axe sobre P1, P6, P11 y P18 en los dos temas, sin violaciones `serious` ni `critical`.
  - En los tres viewports se comprueba que no hay desplazamiento horizontal: `document.documentElement.scrollWidth <= innerWidth`.
- [ ] **Paso 2: generar las capturas.** Comando: `npx playwright test --update-snapshots`, una sola vez. Las capturas se revisan en la revisión visual (flujo-encargos §6.4) antes de aceptar.
- [ ] **Paso 3: verificar.** Comando: `npx playwright test`. Se espera PASS en los 6 proyectos.
- [ ] **Paso 4: commit.** Mensaje: `test(e2e): flujo de citas, estados, teclado y axe`.

---

## Cierre de F1 (fuera de los lotes)

1. **Captura real de la demo:** el propietario ejecuta una vez `python scripts/demo/capturar.py --real` con su clave en `.env`. Cuesta centavos. Después se vuelven a correr las pruebas de contrato y las de Playwright, y se actualizan las capturas si cambian.
2. **Prueba manual de 10 preguntas con la clave real:** en todas, los marcadores deben ser válidos, y debe haber resaltado o aviso P12. Si 2 o más fallan, se ajusta la instrucción en un encargo de corrección.
3. **Revisión visual de Sonnet** y revisión de toda la rama por el subagente Opus. Después, `finishing-a-development-branch`. El merge a `main` necesita el sí del propietario.

## Lotes

| Lote | Tareas | Archivos que tocan | Depende de |
| --- | --- | --- | --- |
| 0 | T0.1 · T0.2 | T0.1: `backend/{main,schemas,settings,errores,storage}.py`, `backend/routers/*`, `backend/core/{citas,vectorstore,llm}.py`, `backend/requirements.txt`, `requirements-dev.txt`, `.env.example`, `requirements.txt` raíz (borrar), `tests/conftest.py`, imports en `tests/`. T0.2: `frontend/` (nuevo, incluido `lib/api/errores.ts`; sin tocar `app.py` ni `requirements.txt`), `.github/workflows/ci.yml` (modificar) | — |
| 1 | T1.1 · T1.2 · T1.3 | T1.1: `backend/storage.py`, `backend/routers/{collections,ingest}.py`, `backend/core/{vectorstore,vstore_chroma,vstore_mini}.py`, `tests/test_{archivos,ingest}.py`, `tests/fixtures/pdfs.py`. T1.2: `backend/core/citas.py`, `tests/test_citas_*.py`, `tests/fixtures/pdf_citas.py`. T1.3: `backend/core/{marcadores,orchestrator,rag,llm}.py`, `backend/routers/chat.py`, `tests/conftest.py`, las 5 pruebas existentes, `tests/test_{marcadores,chat_citas}.py` | Lote 0 |
| 2 | T2.1 · T2.2 · T2.3 | T2.1: `frontend/lib/api/{client,hooks}.ts`. T2.2: `frontend/components/{estructura,fuentes}/*`. T2.3: `frontend/lib/marcadores.ts`, `frontend/components/chat/*` | Lote 0 |
| 3 | T3.1 · T3.2 · T3.3 | T3.1: `frontend/lib/highlight.ts`, `frontend/components/visor/*`, `frontend/package.json`. T3.2: `backend/demo.py`, `backend/main.py`, `backend/core/llm.py`, `backend/routers/{chat,collections,ingest}.py`, `tests/test_demo.py`, `tests/fixtures/demo_min/`. T3.3: `scripts/demo/*`, `demo/*`, `tests/test_demo_contrato.py`, `frontend/lib/api/contrato.test.ts` | Lotes 1 y 2 |
| 4 | T4.1 · T4.2 | T4.1: `frontend/app/page.tsx`, `frontend/app/c/[coleccion]/page.tsx`, `frontend/components/workspace/*`, `frontend/lib/useCitaUrl.ts`. T4.2: `frontend/{app.py,requirements.txt}` (borrar), `frontend/Dockerfile`, `backend/Dockerfile`, `docker-compose.yml`, `.dockerignore`, `tests/test_repo_limpio.py` | Lote 3 |
| 5 | T5.1 | `frontend/playwright.config.ts`, `frontend/e2e/*`, `frontend/package.json`, `.github/workflows/ci.yml` | Lote 4 |

Notas:

- **Lote 2:** puede correr en paralelo con el lote 1, porque no comparten archivos ni dependen entre sí. Si se lanzan juntos, son 6 encargos; como el máximo es 3 a la vez, se lanzan en el orden de la tabla.
- **Lote 3:** T3.3 genera los JSON con el backend de los lotes 1 y 3. T3.2 usa su propia demo mínima de prueba, así que no espera a T3.3.
- **Lote 4:** T4.1 no toca `frontend/package.json`. Si necesita una dependencia nueva, la pide en su entrega y se añade al integrar.
