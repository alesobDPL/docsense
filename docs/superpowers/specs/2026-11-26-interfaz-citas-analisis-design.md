# Interfaz nueva, citas navegables y análisis de la colección

[Volver a los diseños](README.md) · [Hoja de ruta](../../hoja-de-ruta.md)

Estado: **Aprobado** el 2026-11-26, incluido el modo demo (D12). La interfaz nueva no expone resumen, comparación ni clasificación en esta versión.

Cubre dos funcionalidades de la hoja de ruta, que comparten la misma interfaz y el mismo sistema de diseño:

- **F1. Espacio de trabajo con citas navegables.** Una interfaz web nueva en Next.js reemplaza a Streamlit. Al hacer clic en una cita, el PDF se abre en la página citada con el pasaje resaltado.
- **F2. Análisis de la colección.** Una pestaña con un mapa de temas, un mapa de calor de similitud entre documentos, estadísticas por documento y términos clave.

Cada funcionalidad tendrá su propio plan, escrito justo antes de implementarla: primero F1 y después F2.

## Bocetos aprobados

Los bocetos son la referencia visual. El texto de los PDFs de los bocetos es de relleno y la tipografía con serifa que usan solo simula una página: en la aplicación, el PDF se dibuja con PDF.js.

| Pantalla | Claro | Oscuro |
| --- | --- | --- |
| Espacio de trabajo (chat y visor) | [workspace-claro.html](assets/2026-11-26-interfaz/workspace-claro.html) | [workspace-oscuro.html](assets/2026-11-26-interfaz/workspace-oscuro.html) |
| Análisis | [analisis-claro.html](assets/2026-11-26-interfaz/analisis-claro.html) | [analisis-oscuro.html](assets/2026-11-26-interfaz/analisis-oscuro.html) |

El propietario aprobó la versión clara el 2026-11-26 y la oscura el mismo día.

## Objetivos

1. Que cada respuesta del chat pueda verificarse con un clic: la cita lleva al pasaje exacto del PDF original.
2. Que una colección se entienda de un vistazo: de qué temas trata, qué documentos se parecen y qué términos dominan.
3. Una interfaz propia, sobria y legible, en tema claro y oscuro, usable en escritorio, tableta y móvil.
4. Que cualquiera pueda probar el proyecto sin costo y que las pruebas de interfaz corran en CI sin clave de OpenAI.

### Terminado cuando

- **F1:** con una colección de varios PDFs, al hacer clic en cualquier cita de una respuesta el visor abre el documento en la página citada y marca el pasaje. Si no se encuentra el pasaje, abre la página y lo dice. Las pantallas clave de F1 pasan las capturas de Playwright en los tres viewports y los dos temas, y el propietario las recorre y las aprueba. Streamlit ya no existe en el repo y `docker compose up` levanta el backend y la interfaz nueva.
- **F2:** la pestaña Análisis muestra las cuatro vistas de los bocetos con datos reales, incluidos los estados vacío, calculando y error. Funciona en los tres viewports y los dos temas, y el propietario la aprueba.

## Alcance

**Entra:**

- Frontend nuevo en Next.js (sección [Frontend](#frontend)).
- Backend: guardar los PDFs subidos, citas estructuradas con el pasaje y su posición en la página, un endpoint de análisis, contratos con Pydantic y un endpoint de configuración.
- Modo demo con datos precalculados ([Modo demo](#modo-demo)).
- Pruebas: pytest para el backend nuevo, Vitest para la lógica del frontend y Playwright para las capturas.
- La deuda técnica que este trabajo toca ([Deuda técnica que entra](#deuda-técnica-que-entra)).

**No entra:**

- OCR para PDFs escaneados. Un PDF sin texto se indexa vacío, como hoy, y la interfaz lo avisa.
- Reordenamiento con cross-encoder y detección de intención con el modelo.
- Autenticación, multiusuario y despliegue público, incluido el de la demo.
- Editar o anotar los PDFs.
- Rediseñar los endpoints de resumen, comparación y clasificación más allá de lo que pide el análisis. Siguen disponibles en la API; la interfaz nueva no los expone en esta versión.

## Decisiones

| # | Decisión | Por qué |
| --- | --- | --- |
| D1 | Un solo spec para F1 y F2, con dos planes | Comparten tokens, componentes, la barra superior y los contratos. Separar los planes mantiene lotes pequeños. |
| D2 | Next.js con App Router y TypeScript en vez de Streamlit | Streamlit no permite el visor con resaltado ni las vistas interactivas con el detalle de los bocetos. |
| D3 | Se reutiliza el backend FastAPI y se amplía | La ingesta, el RAG y los guardrails funcionan y tienen pruebas. |
| D4 | El backend guarda una copia de cada PDF subido | Hoy el PDF se lee en memoria y se descarta; sin el archivo no hay visor. |
| D5 | La respuesta usa marcadores `[n]` y trae una lista `citations` estructurada | El texto `(Doc: …, pág …)` no se puede enlazar de forma fiable. |
| D6 | El pasaje a resaltar se elige por solapamiento léxico, sin llamadas al modelo | Un fragmento ocupa casi una página; resaltarlo entero no ayuda. Elegir una o dos oraciones así no cuesta nada. |
| D7 | La posición del pasaje se calcula en el backend con pdfplumber y viaja dentro de la cita | El backend ya extrae las palabras con coordenadas; el frontend solo escala rectángulos. Evita una llamada extra por cita. |
| D8 | El análisis se calcula en el backend y se guarda en caché por colección | KMeans, PCA y TF-IDF ya están disponibles con scikit-learn. La caché evita recalcular y volver a pagar los nombres de los temas. |
| D9 | Solo los 3 temas más grandes tienen color; el resto se agrupa en «Otros» | La paleta de 3 tonos pasó el validador de daltonismo en claro y oscuro. Más tonos exigirían validar otra paleta. |
| D10 | Tema oscuro propio, no invertido: la interfaz cambia, el PDF queda claro | Así lo aprobó el propietario. Un PDF invertido se lee mal y altera imágenes y gráficos. |
| D11 | Modelo por defecto `gpt-4o-mini`, configurable con `LLM_MODEL` | Es el más barato que da respuestas aceptables; el usuario usa su propia clave. |
| D12 | Modo demo con datos precalculados y sin llamadas a OpenAI | Permite probar sin clave y hace gratis las pruebas de interfaz en CI. |

## Arquitectura

```
Navegador ──> Next.js (interfaz, puerto 3000)
                 │  /api/* se reenvía al backend
                 v
              FastAPI (puerto 8000)
                 ├─ core/ingesta: pdfplumber, fragmentos, embeddings ─> vector store (Chroma)
                 ├─ data/files/: copia de cada PDF subido
                 ├─ core/citas: marcadores [n], pasaje y rectángulos
                 ├─ core/analisis: temas, proyección, similitud ─> data/analytics/ (caché)
                 └─ demo/: datos precalculados (solo con DEMO_MODE=1)
```

`DATA_DIR` (por defecto `data/`) guarda los archivos y la caché. En Docker es un volumen, igual que el de Chroma.

## Backend

### Guardar los PDFs

- En `POST /ingest`, después de leer cada archivo, el backend lo guarda en `DATA_DIR/files/<col>/<doc_id>.pdf`.
  - `<col>` son los primeros 16 caracteres hexadecimales del SHA-1 del nombre de la colección. Así ningún nombre puede escapar de la carpeta.
  - `doc_id` es el que ya se calcula: los primeros 16 caracteres del SHA-1 del contenido.
- `DELETE /collections/{c}` borra también su carpeta de archivos y su caché de análisis.
- Los documentos indexados antes de este cambio no tienen archivo. La lista de documentos lo indica con `has_file: false` y el visor muestra el estado «archivo no guardado».

### Contratos

Todos los endpoints nuevos y los que cambian usan modelos Pydantic para la petición y la respuesta. Los modelos viven en `backend/schemas.py`. Los tipos del frontend se generan a mano en `frontend/lib/api/types.ts` a partir de esos modelos, y una prueba de contrato compara las respuestas de demo con los tipos.

### Endpoints

| Método y ruta | Estado | Respuesta |
| --- | --- | --- |
| `GET /config` | nuevo | `{demo: bool, model: str, max_files: int, version: str}` |
| `GET /collections` | nuevo | `[{name, docs, chunks}]` |
| `GET /collections/{c}/docs` | cambia | `[{doc_id, doc_title, pages, chunks, has_file}]` |
| `GET /collections/{c}/docs/{doc_id}/file` | nuevo | El PDF, `application/pdf`. 404 si no existe. `doc_id` debe ser hexadecimal de 16 caracteres. |
| `POST /ingest` | cambia | Igual que hoy, más el guardado del archivo. Devuelve los `doc_id` creados. 403 en modo demo. |
| `POST /chat` | cambia | Ver [Citas estructuradas](#citas-estructuradas). |
| `GET /collections/{c}/analytics?refresh=0` | nuevo | Ver [Análisis](#análisis). |
| `DELETE /collections/{c}` | cambia | Borra también archivos y caché. 403 en modo demo. |
| `GET /debug/retrieval` | se arregla | Hoy está definido dos veces; queda una sola definición. |

### Citas estructuradas

**Cómo responde el modelo.** El contexto que recibe el modelo numera la evidencia: `[1] (Informe anual, pág 4) …texto…`. La instrucción le pide citar con el número entre corchetes después de cada afirmación, y solo con números que existan.

**Qué hace el backend con la respuesta:**

1. Busca los marcadores `[n]`. Un número que no corresponde a ninguna evidencia se elimina del texto.
2. Renumera las citas en orden de aparición, 1, 2, 3…, y reescribe los marcadores para que coincidan.
3. Por cada cita, elige el pasaje y calcula su posición en la página (secciones siguientes).
4. Si la respuesta no trae ningún marcador y no es una abstención, reintenta una vez, como hoy se hace con `(Doc:`. Si el reintento tampoco trae marcadores, devuelve la respuesta sin citas y `metrics.citations_missing = true`.
5. `FAKE_LLM=1` produce respuestas con marcadores para que las pruebas cubran este camino.

**Respuesta de `POST /chat`:**

```json
{
  "answer": "La política exige cifrar los respaldos [1] y revisarlos cada trimestre [2].",
  "intent": "qa",
  "abstained": false,
  "citations": [
    {
      "n": 1,
      "doc_id": "3f9a1c0b7d2e4a51",
      "doc_title": "Política de datos",
      "page": 4,
      "chunk_id": "…",
      "score": 0.82,
      "quote": "Todos los respaldos se cifran antes de salir del servidor de origen.",
      "highlight": {
        "page_width": 595.0,
        "page_height": 842.0,
        "rects": [{ "x0": 72.0, "top": 301.5, "x1": 523.1, "bottom": 314.2 }]
      }
    }
  ],
  "chunks_used": [{ "doc": "Política de datos", "doc_id": "3f9a1c0b7d2e4a51", "page": 4, "chunk_id": "…", "score": 0.82 }],
  "metrics": {}
}
```

- `highlight` es `null` si no se encontró el pasaje en la página o si el archivo no está guardado.
- Las coordenadas están en puntos PDF, con el origen arriba a la izquierda, como las da pdfplumber.
- `chunks_used` mantiene sus campos actuales y suma `doc_id` y `chunk_id`.
- Las pruebas que hoy buscan `(Doc:` en la respuesta pasan a comprobar `citations`.

### Elegir el pasaje

Un fragmento tiene hasta 700 tokens: casi una página. Se resaltan una o dos oraciones dentro de él.

1. Dividir el texto del fragmento en oraciones: un punto, signo de cierre de interrogación o de exclamación seguido de espacio o salto de línea.
2. Tomar la oración de la respuesta que contiene el marcador `[n]`.
3. Normalizar ambas: minúsculas, sin tildes, sin puntuación, sin palabras vacías (lista corta en español y en inglés) y sin palabras de menos de 3 letras.
4. Puntuar cada oración del fragmento con el índice de Jaccard contra la oración de la respuesta y quedarse con la mejor.
5. Si la mejor tiene menos de 12 palabras, sumar la siguiente. Máximo 2 oraciones y 400 caracteres.
6. Si ninguna oración comparte palabras, usar la primera oración del fragmento.

Es una función pura en `core/citas.py`, con pruebas de casos en español y en inglés.

### Ubicar el pasaje en la página

1. Abrir el PDF guardado con pdfplumber y extraer las palabras de la página con `extract_words`.
2. Normalizar las palabras de la página y las del pasaje igual que en el paso 3 anterior, pero sin quitar palabras vacías.
3. Buscar la secuencia exacta del pasaje entre las palabras de la página.
4. Si no aparece, recorrer ventanas del mismo largo y quedarse con la de mayor parecido (`difflib.SequenceMatcher`). Se acepta si el parecido es al menos 0,8.
5. Unir las palabras encontradas en un rectángulo por línea. Dos palabras están en la misma línea si su `top` difiere en menos de 3 puntos.
6. Si no hay coincidencia aceptable, `highlight` es `null`.

Abrir una página con pdfplumber tarda decenas de milisegundos; con 6 citas como máximo no hace falta caché.

### Análisis

`GET /collections/{c}/analytics` devuelve todo lo que dibuja la pestaña en una sola respuesta.

**Cálculo:**

- **Datos de entrada:** los embeddings, textos y metadatos de todos los fragmentos de la colección, leídos del vector store.
- **Mínimo:** 2 documentos y 20 fragmentos. Con menos, responde `status: "insufficient"` y el motivo.
- **Temas:** KMeans sobre los embeddings normalizados, con `k` de 2 a 5 elegido por silhouette con distancia coseno y `random_state` fijo. La lógica actual de `/classify` se mueve a `core/analisis.py` y `/classify` la reutiliza.
- **Nombre de cada tema:** una llamada al modelo por colección con los términos clave y 3 extractos por tema. Pide nombres de hasta 4 palabras en el idioma de los documentos. Si la llamada falla, o con `FAKE_LLM`, el nombre son los dos términos más fuertes.
- **Términos clave:** TF-IDF por tema, tratando el texto de cada tema como un documento. Se guardan los 8 términos más fuertes, sin palabras vacías en español ni en inglés.
- **Mapa:** PCA a 2 dimensiones de los embeddings normalizados. Con más de 2.000 fragmentos se toma una muestra uniforme de 2.000, con semilla fija.
- **Similitud entre documentos:** el centroide normalizado de los embeddings de cada documento y el coseno entre centroides.
- **Mezcla de temas por documento:** la proporción de sus fragmentos en cada tema.
- **Color:** los 3 temas con más fragmentos reciben `color_slot` 0, 1 y 2, en orden de tamaño; el resto, `null`, y se muestran como «Otros».

**Caché:**

- Se guarda en `DATA_DIR/analytics/<col>.json`, con una huella: el SHA-1 de los `chunk_id` ordenados, más los parámetros y la versión del cálculo.
- Si la huella coincide, se sirve la caché. Subir o borrar documentos cambia la huella.
- `refresh=1` recalcula y vuelve a nombrar los temas; es el botón «Recalcular».

**Respuesta:**

```json
{
  "status": "ok",
  "reason": null,
  "fingerprint": "…",
  "computed_at": "2026-11-26T15:04:00Z",
  "stats": { "docs": 3, "pages": 41, "chunks": 168, "words": 52310 },
  "topics": [
    { "id": 0, "label": "Seguridad de la información", "size": 64, "color_slot": 0,
      "terms": [{ "term": "cifrado", "weight": 0.31 }] }
  ],
  "docs": [
    { "doc_id": "…", "doc_title": "Política de datos", "pages": 12, "chunks": 47, "words": 14020,
      "topic_mix": [{ "topic": 0, "share": 0.62 }] }
  ],
  "points": [{ "chunk_id": "…", "doc_id": "…", "page": 4, "topic": 0, "x": 0.41, "y": -1.2 }],
  "similarity": { "doc_ids": ["…", "…"], "matrix": [[1.0, 0.42], [0.42, 1.0]] }
}
```

El endpoint es síncrono y FastAPI lo ejecuta en su pool de hilos. Con 5 documentos tarda pocos segundos, sin contar la llamada para nombrar los temas.

### Configuración

| Variable | Por defecto | Para qué |
| --- | --- | --- |
| `LLM_MODEL` | `gpt-4o-mini` | Modelo del chat y de los nombres de temas |
| `EMBEDDING_MODEL` | `text-embedding-3-small` | Modelo de embeddings |
| `DATA_DIR` | `data` | Archivos guardados y caché de análisis |
| `DEMO_MODE` | `0` | Modo demo |
| `VSTORE_BACKEND` | `chroma` | Hoy, si falta, se usa `mini`; pasa a `chroma` por defecto |
| `BACKEND_URL` | `http://backend:8000` | Destino del reenvío `/api/*` del frontend |
| `CORS_ORIGINS` | `http://localhost:3000` | Reemplaza el CORS abierto |

`.env.example` se actualiza con estas variables. La clave se pone solo en `.env`, que no se versiona.

Si falta `OPENAI_API_KEY` fuera del modo demo, el backend arranca igual y `/chat`, `/ingest` y el análisis responden 503 con el código `missing_api_key`. La interfaz muestra cómo configurarla en `.env`. Nunca pide la clave en pantalla.

## Modo demo

Aprobado por el propietario el 2026-11-26 (D12).

- Con `DEMO_MODE=1`, el backend sirve una colección fija desde `demo/` y nunca llama a OpenAI.
  - Si algo intenta llamar a OpenAI, el cliente lanza un error en vez de hacer la petición, y una prueba lo comprueba.
- `demo/` contiene:
  - `files/`: 3 PDFs de una empresa inventada, sin parecido con una organización real (un informe anual 2025, una política de datos y un manual de operación).
  - `collection.json`: los documentos y sus fragmentos con embeddings, para llenar el vector store al arrancar.
  - `chat/`: las respuestas a 4 preguntas sugeridas, con sus citas y `highlight`.
  - `analytics.json`: el resultado del análisis.
- `scripts/demo/generar_pdfs.py` crea los PDFs a partir de textos en Markdown, también versionados en `demo/fuentes/`. Usa reportlab, que solo se instala para este script.
- `scripts/demo/capturar.py` levanta el backend con una clave real, ingiere los PDFs, hace las 4 preguntas, pide el análisis y guarda los JSON. Lo ejecuta el propietario una vez, con su clave, y cuesta centavos. Mientras tanto, los JSON se generan con `FAKE_LLM=1` para que las pruebas funcionen.
- En la interfaz:
  - la barra superior muestra «Modo demo · sin costo»;
  - subir y borrar documentos están deshabilitados, con una nota que explica cómo usar la versión completa;
  - el chat ofrece las 4 preguntas sugeridas;
  - una pregunta libre recibe un mensaje fijo: en la demo solo se pueden usar las preguntas sugeridas, y para preguntar lo que quieras hay que clonar el repo y usar tu clave.
- `POST /chat` acepta un campo opcional `suggestion_id`, que el frontend envía al elegir una pregunta sugerida.

## Frontend

### Tecnología

| Necesidad | Elección |
| --- | --- |
| Marco | Next.js, versión estable vigente al iniciar el lote 0, con App Router y TypeScript estricto |
| Estilos | Tailwind CSS, con los tokens como variables CSS |
| Componentes base | shadcn/ui sobre Radix: Tabs, DropdownMenu, Sheet, Tooltip, Dialog, Toast |
| Datos | TanStack Query: caché, estados de carga y reintentos |
| Visor | react-pdf (PDF.js), con una capa propia para los rectángulos |
| Gráficos | SVG propio con d3-scale; el mapa de calor es una cuadrícula CSS. Sin librerías de gráficos completas. |
| Íconos | lucide-react. Nunca emojis como íconos. |
| Tema | next-themes: claro, oscuro o el del sistema; el del sistema por defecto |
| Fuentes | Geist y Geist Mono con next/font |
| Pruebas | Vitest con Testing Library, Playwright |

En Docker, el frontend se construye en modo `standalone` y corre en Node; reemplaza al servicio de Streamlit en `docker-compose.yml`.

### Rutas

| Ruta | Pantalla |
| --- | --- |
| `/` | Abre la última colección usada o, si no hay ninguna, el estado vacío |
| `/c/[coleccion]` | Espacio de trabajo: fuentes, chat y visor |
| `/c/[coleccion]?doc=<doc_id>&page=<n>&cita=<n>` | Igual, con el visor abierto en ese documento, página y cita. Enlazable y compatible con el botón Atrás. |
| `/c/[coleccion]/analisis` | Análisis |

`next.config` reenvía `/api/*` a `BACKEND_URL`. El historial del chat vive en memoria del navegador durante la sesión; no se guarda en el servidor.

### Tokens

Los tokens se definen una vez como variables CSS en `app/globals.css`, en `:root` para el tema claro y en `.dark` para el oscuro, y Tailwind los expone como colores. Ningún componente usa un hexadecimal directo.

**Color de la interfaz:**

| Token | Uso | Claro | Oscuro |
| --- | --- | --- | --- |
| `--bg` | Fondo de la aplicación | `#FAFAF9` | `#0C0A09` |
| `--surface` | Tarjetas, chat, paneles | `#FFFFFF` | `#1C1917` |
| `--side` | Barra lateral de fuentes | `#F5F5F4` | `#161412` |
| `--line` | Bordes y divisores | `#E7E5E4` | `#2E2A27` |
| `--line-strong` | Bordes de controles y hover | `#D6D3D1` | `#44403C` |
| `--ink` | Texto principal | `#1C1917` | `#F5F5F4` |
| `--ink-2` | Texto secundario | `#44403C` | `#D6D3D1` |
| `--muted` | Metadatos y ayudas | `#78716C` | `#A8A29E` |
| `--hl` | Resaltado del pasaje en el PDF | `#FDE68A` | `#FDE68A` |
| `--hl-soft` | Fondo de la cita activa en el chat | `#FEF3C7` | `rgba(253,230,138,.10)` |
| `--hl-ink` | Texto e ícono de la cita activa | `#92400E` | `#FCD34D` |
| `--focus` | Anillo de foco | `#2563EB` | `#60A5FA` |
| `--grid` | Cuadrícula de los gráficos | `#E1E0D9` | `#2C2A27` |
| `--viewer-bg` | Fondo detrás de la página PDF | `--side` | `#0F0D0C` |
| `--paper` | Página PDF en tema oscuro | — | `#EDEBE7`, con brillo atenuado al 92 % |
| `--chart-surface` | Fondo del mapa de temas | `--surface` | `#1A1816` |
| `--danger` | Errores | `#B91C1C` | `#F87171` |

El resaltado del PDF es el mismo amarillo en ambos temas porque se dibuja sobre el papel, que siempre es claro.

**Tipografía:**

- **Interfaz:** Geist. **Números, páginas y métricas:** Geist Mono, con cifras tabulares.
- **Escala:** 12, 13, 14, 15, 18 y 24 px. 13 para la interfaz, 15 para el texto de las respuestas, 12 para metadatos, 18 y 24 para títulos. Ningún texto de lectura por debajo de 12 px; solo las etiquetas de los ejes pueden usar 11 px.
- En móvil, el texto de las respuestas y el campo de pregunta usan 16 px, para que el navegador no amplíe la página al escribir.
- **Peso:** 400, 500 y 600. **Interlineado:** 1,6 en las respuestas y 1,4 en la interfaz. Títulos con `letter-spacing: -0.02em`.
- **Etiquetas en mayúsculas pequeñas:** 11 px, peso 600 y `letter-spacing: 0.06em`, solo para encabezados de sección.

**Espacio, forma y movimiento:**

- **Espaciado:** múltiplos de 4 px: 4, 8, 12, 16, 20, 24, 32, 48.
- **Radios:** 6 px en controles, 8 px en tarjetas, 10 px en paneles y 999 px en chips y píldoras.
- **Sombras:** solo en elementos flotantes.
  - `--shadow-sm`: `0 1px 2px rgba(28,25,23,.04)`.
  - `--shadow-pop`: `0 1px 2px rgba(28,25,23,.04), 0 12px 32px -12px rgba(28,25,23,.18)`.
  - En oscuro, las sombras usan negro y los bordes hacen la mayor parte del trabajo.
- **Movimiento:** 120 a 150 ms para hover y foco, 200 ms para abrir paneles y 300 ms para las barras. Solo opacidad y transformaciones. Con `prefers-reduced-motion`, sin animaciones.

### Paleta de datos

Validada con el validador de dataviz en claro y oscuro.

| Uso | Claro | Oscuro |
| --- | --- | --- |
| Tema 1 (`color_slot` 0) | `#2A78D6` | `#3987E5` |
| Tema 2 (`color_slot` 1) | `#EB6834` | `#D95926` |
| Tema 3 (`color_slot` 2) | `#1BAF7A` | `#199E70` |
| Otros: anillo en el mapa | `#A8A29E` | `#78716C` |
| Otros: barra | `#D6D3D1` | `#57534E` |

- **Mapa de calor:** rampa azul de 13 pasos, de `#CDE2FB` a `#0D366B`. En claro, más similitud es más oscuro; en oscuro la rampa se invierte y más similitud es más claro. Los pasos exactos están en los bocetos.
- **Colores fijos por tema:** el color sigue al tema, no a su posición. Filtrar no vuelve a pintar los temas que quedan.
- **Texto:** los valores, etiquetas y leyendas usan los tokens de texto, nunca el color de la serie.
- **Cambiar la paleta:** añadir un cuarto color exige volver a correr el validador.

### Componentes

**Estructura y chat (F1):**

| Componente | Qué hace |
| --- | --- |
| `AppHeader` | Logotipo, selector de colección, pestañas Chat y Análisis, distintivo de demo y botón de tema |
| `CollectionSwitcher` | Menú con las colecciones, la cantidad de documentos de cada una y «Nueva colección» |
| `SourcesSidebar` | Lista de documentos con páginas, el documento abierto marcado, zona para subir PDFs y estado de indexación |
| `UploadDropzone` | Arrastrar o elegir hasta 5 PDFs. Valida tipo y cantidad antes de enviar. |
| `ChatThread` | Mensajes del usuario y respuestas, con desplazamiento automático salvo que el usuario haya subido |
| `AnswerBlock` | El texto de la respuesta con sus `CitationChip` en línea y la lista de fuentes al pie |
| `CitationChip` | Botón con el número de la cita. Al pasar el cursor o enfocar, muestra documento, página y extracto; al hacer clic, abre el visor. La cita activa usa `--hl-soft` y `--hl-ink`. |
| `SuggestedQuestions` | Preguntas sugeridas en el chat vacío |
| `Composer` | Campo de pregunta con envío por Enter y Shift+Enter para salto de línea; se bloquea mientras responde |

**Visor (F1):**

| Componente | Qué hace |
| --- | --- |
| `PdfViewer` | Página actual con PDF.js, barra con título, página n/N, anterior y siguiente, zoom y cerrar |
| `HighlightLayer` | Rectángulos del pasaje escalados al ancho dibujado, con `--hl` y mezcla `multiply` |
| `CitedNote` | Nota sobre la página: «Citado en la respuesta [n]», con el extracto |

**Análisis (F2):**

| Componente | Qué hace |
| --- | --- |
| `StatTile` | Cifra grande con su etiqueta: documentos, páginas, fragmentos y palabras |
| `TopicMap` | Puntos de la proyección coloreados por tema, con tooltip y fijado al hacer clic. Al fijar un punto, ofrece abrir esa página en el chat. |
| `SimilarityHeatmap` | Cuadrícula documento por documento con el valor en cada celda y tooltip |
| `DocTopicTable` | Una fila por documento con su barra apilada de mezcla de temas y sus métricas |
| `KeyTerms` | Términos clave por tema, con barras de peso |
| `Legend` | Leyenda de temas, siempre visible cuando hay 2 o más |
| `ChartTooltip` | Tooltip común de los gráficos |
| `DataTableToggle` | «Ver como tabla» para cada gráfico |

**Comunes:** `EmptyState`, `Skeleton`, `ErrorBanner`, `Toast`, `ThemeToggle`, `DemoBadge`.

Detalles de los gráficos, según los bocetos:

- Marcas finas; separación de 2 px del color de la superficie entre segmentos de barras apiladas y un anillo de 2 px en los puntos que se superponen.
- Puntos de al menos 8 px y zonas de clic más grandes que el punto.
- Cuadrícula y ejes discretos con `--grid`.

### Pantallas clave y estados

Esta lista guía las capturas de Playwright y la revisión visual. Cada estado se captura en tema claro y oscuro.

| # | Pantalla | Estado | Qué se ve |
| --- | --- | --- | --- |
| P1 | Espacio de trabajo | Sin colecciones | Bienvenida con la zona para subir PDFs y una línea sobre qué hace la app |
| P2 | Espacio de trabajo | Subiendo e indexando | Cada archivo con su progreso; el chat deshabilitado con «Indexando N documentos…» |
| P3 | Espacio de trabajo | Error de subida | Archivo no PDF, más de 5, PDF sin texto o fallo del servidor, cada uno con su mensaje junto al archivo |
| P4 | Chat | Vacío | Preguntas sugeridas basadas en los títulos de los documentos (en la demo, las 4 fijas) |
| P5 | Chat | Respondiendo | El mensaje del usuario y un esqueleto con «Buscando en N documentos…» |
| P6 | Chat | Respuesta con citas | Como el boceto: chips numerados y lista de fuentes al pie |
| P7 | Chat | Abstención | La respuesta explica que no encontró evidencia suficiente y sugiere reformular, sin chips |
| P8 | Chat | Error | Banner con el motivo y «Reintentar». Si falta la clave, explica cómo ponerla en `.env`. |
| P9 | Visor | Cerrado | El chat ocupa el ancho; un texto invita a hacer clic en una cita |
| P10 | Visor | Cargando | Esqueleto del tamaño de la página, sin saltos de diseño |
| P11 | Visor | Pasaje resaltado | Como el boceto: página citada, pasaje en amarillo, `CitedNote` |
| P12 | Visor | Pasaje no encontrado | Página abierta y aviso: «No pude marcar el pasaje exacto; está en esta página.» |
| P13 | Visor | Archivo no guardado | Explica que el documento se indexó antes de guardar archivos y ofrece volver a subirlo |
| P14 | Análisis | Datos insuficientes | Explica el mínimo (2 documentos y 20 fragmentos) y enlaza a subir más |
| P15 | Análisis | Calculando | Esqueletos de las cuatro vistas y «Agrupando N fragmentos…» |
| P16 | Análisis | Con datos | Como el boceto: estadísticas, mapa, mapa de calor, tabla y términos |
| P17 | Análisis | Error | Banner con «Reintentar»; si había caché, se muestra con la fecha y un aviso |
| P18 | Cualquiera | Modo demo | Distintivo en la barra y subida deshabilitada con su nota |

### Viewports

| Viewport | Espacio de trabajo | Análisis |
| --- | --- | --- |
| Escritorio, 1440 × 900 | Tres columnas: fuentes, chat y visor | Cuadrícula como el boceto |
| Tableta, 1024 × 768 | Fuentes plegables; el visor se abre como panel lateral sobre el chat | Dos columnas; el mapa ocupa el ancho |
| Móvil, 390 × 844 | Pestañas Chat y Fuente bajo la barra; las fuentes en un menú. Al tocar una cita se cambia a Fuente; Atrás vuelve al chat. | Una columna; el mapa de calor se desplaza en horizontal dentro de su tarjeta y la página no |

Sin desplazamiento horizontal de la página en ningún viewport. Los controles táctiles miden al menos 44 × 44 px en tableta y móvil.

### Accesibilidad

- Contraste de al menos 4,5:1 en texto y 3:1 en controles y en el anillo de foco, en ambos temas. Se comprueba con axe en Playwright.
- Todo se puede usar con teclado. El orden de tabulación sigue la lectura. Anillo de foco visible con `--focus`.
- Los `CitationChip` son botones con `aria-label` «Cita n: documento, página p». Al abrir el visor, el foco va a la página, y Escape lo cierra y devuelve el foco a la cita.
- El chat anuncia las respuestas nuevas con una región `aria-live="polite"`.
- Los gráficos tienen título y descripción. Cada uno ofrece «Ver como tabla». Las celdas del mapa de calor tienen `aria-label` con los dos documentos y el valor.
- La identidad de los temas nunca depende solo del color: leyenda siempre visible y nombre del tema en tooltips y tablas.
- Se respeta `prefers-reduced-motion` y el zoom del navegador hasta 200 %.

### Textos

- Toda la interfaz está en español, con mayúscula solo al inicio.
- Los mensajes de error dicen qué pasó y qué hacer, sin jerga técnica ni códigos.
- Los textos visibles viven en `frontend/lib/textos.ts`, para revisarlos juntos.

## Pruebas

| Capa | Herramienta | Qué cubre |
| --- | --- | --- |
| Backend | pytest con `FAKE_LLM=1` | Guardado y servido de PDFs, incluida una ruta maliciosa; citas: renumeración, números inválidos, reintento, abstención; elección del pasaje; ubicación en la página con un PDF de prueba; análisis: datos insuficientes, determinismo con semilla fija, caché y huella; modo demo sin llamadas a OpenAI; 503 sin clave |
| Backend | pytest | Las 5 pruebas actuales siguen pasando, adaptadas a `citations` |
| Frontend | Vitest y Testing Library | Escalado de rectángulos, asignación de colores por `color_slot`, rampa del mapa de calor, sustitución de marcadores por chips, estados de cada componente |
| Contrato | Vitest | Los JSON de `demo/` cumplen los tipos de `types.ts` |
| Interfaz | Playwright contra `DEMO_MODE=1` | Las pantallas P1 a P18 en los 3 viewports y los 2 temas; el flujo de clic en una cita hasta el resaltado; navegación con teclado; axe sin violaciones graves |

- Los estados que la demo no produce por sí sola, como error, cargando o sin colecciones, se obtienen interceptando las respuestas de la API en Playwright.
- CI corre las tres capas sin clave de OpenAI.
- Las capturas de referencia se guardan en el repo y se aprueban en la revisión visual. Las capturas finales para el README van a `docs/img/` en F3.

## Deuda técnica que entra

Del listado de [arquitectura](../../arquitectura/README.md#deuda-técnica-conocida):

- Endpoints sin modelos Pydantic: los nuevos y los que cambian los usan.
- `/debug/retrieval` duplicado: queda uno.
- `main.py` mezcla rutas y lógica: la lógica nueva va a `core/citas.py` y `core/analisis.py`, y los endpoints nuevos a `backend/routers/`.
- `on_event` obsoleto: se reemplaza por `lifespan`, necesario para cargar la demo al arrancar.
- CORS abierto: se limita con `CORS_ORIGINS`.
- `mini` por defecto: pasa a `chroma`.
- `requirements.txt` antiguo en la raíz, en UTF-16: se borra; las dependencias viven en `backend/requirements.txt`.
- Interfaz de Streamlit que muestra JSON crudo: se borra en el último lote de F1.

El resto de la deuda queda como está.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El modelo no usa bien los marcadores `[n]` | Instrucción con ejemplo, reintento, validación de números y prueba manual con 10 preguntas antes de cerrar F1 |
| El texto de pdfplumber no coincide palabra por palabra con el del fragmento (guiones, ligaduras, columnas) | Normalización y búsqueda aproximada; si falla, se abre la página con el aviso P12 |
| PDFs grandes o escaneados | El visor carga página a página; un PDF sin texto avisa en la subida |
| El análisis tarda con colecciones grandes | Muestra de 2.000 puntos, caché por huella y estado P15 |
| Nombres de temas pobres o en otro idioma | Se pide el idioma de los documentos; si falla, se usan los términos clave. «Recalcular» permite reintentar. |
| El reenvío `/api/*` de Next.js limita el tamaño de las subidas | Se prueba con 5 PDFs de 10 MB en el lote de subida; si falla, la subida va directo al backend con CORS |
| Diferencias de dibujo entre navegadores en las capturas | Playwright con Chromium fijo y un umbral de diferencia pequeño |

## Orden de trabajo

El detalle va en los planes. A grandes rasgos:

- **F1:**
  1. Lote 0: contratos Pydantic y tipos del frontend, tokens y estructura de Next.js.
  2. Backend de archivos y citas.
  3. Estructura de la interfaz con el chat.
  4. Visor con resaltado.
  5. Modo demo y Playwright.
  6. Borrar Streamlit y actualizar Docker.
- **F2:**
  1. Backend de análisis.
  2. Vistas de la pestaña.
  3. Estados, móvil y capturas.

## Preguntas para el propietario

Respondidas el 2026-11-26.

1. ¿Apruebas el modo demo tal como está descrito (D12)? Si no, se quita la sección y las pruebas de Playwright usan respuestas simuladas. **Sí.**
2. ¿Te parece bien que la interfaz nueva no exponga por ahora resumen, comparación y clasificación? Siguen en la API y podrían volver como una funcionalidad aparte. **Sí.**
3. El nombre de la empresa inventada de los PDFs de demo se fija en el plan. ¿Tienes alguna preferencia de rubro? **Logística de cadena de frío: *Ventisca Logística*.**
