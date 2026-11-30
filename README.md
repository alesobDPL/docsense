# docsense

Chat con respuestas citadas sobre tus PDFs: cada cita abre el documento en la página exacta con el pasaje resaltado.

[![CI](https://github.com/alesobDPL/docsense/actions/workflows/ci.yml/badge.svg)](https://github.com/alesobDPL/docsense/actions/workflows/ci.yml)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)

![Animación de la demo: se elige una pregunta sugerida, llega la respuesta con citas numeradas y, al pulsar la cita 1, el PDF se abre en la página citada con el pasaje resaltado.](docs/img/flujo-cita.gif)

## Qué hace

- Organiza tus PDFs en colecciones.
- Muestra citas numeradas en el chat. Al pulsar una cita, el visor abre la página citada y resalta el pasaje si puede localizarlo.
- Indica cuándo no encuentra evidencia suficiente para responder.
- Admite solicitudes de resumen, comparación y clasificación por temas desde el chat.
- Explora el mapa de temas, la similitud entre documentos, los temas por documento y los términos clave en la pestaña Análisis.
- Ofrece temas claro y oscuro y adapta el espacio de trabajo a pantallas móviles.

## Capturas

| Cita en escritorio | Análisis | Cita en móvil |
| --- | --- | --- |
| ![Chat junto al PDF con el pasaje de la primera cita resaltado en tema oscuro](docs/img/cita-oscuro.png) | ![Panel de análisis con el mapa de temas y la matriz de similitud en tema claro](docs/img/analisis-claro.png) | ![Pestaña Fuente en un móvil con el pasaje de la primera cita resaltado en tema oscuro](docs/img/movil-cita.png) |
| La respuesta y su fuente se ven lado a lado. | El análisis muestra los temas y las relaciones de la colección. | La pestaña Fuente muestra la página citada. |

## Pruébalo con la demo

1. Instala Docker con Compose.
2. Desde la raíz del repositorio, copia la plantilla con `cp .env.example .env` en Bash o `Copy-Item .env.example .env` en PowerShell.
3. Pon `DEMO_MODE=1` en `.env` y deja `OPENAI_API_KEY` vacía.
4. Ejecuta `docker compose up --build`.
5. Abre <http://localhost:3000>.

La colección Ventisca Logística incluye tres documentos ficticios, cuatro preguntas sugeridas con sus respuestas y el análisis precalculado. La demo funciona **sin clave** y deshabilita la subida y el borrado de archivos.

## Con tus PDFs

1. Pon `DEMO_MODE=0` en tu `.env` local y asigna tu clave a `OPENAI_API_KEY`. Mantén la clave fuera del repositorio.
2. Arranca con `docker compose up --build` y abre <http://localhost:3000>.
3. Sube PDFs con texto a una colección. `MAX_FILES` fija el límite por subida en cinco archivos por defecto.

Las preguntas y el cálculo de un análisis nuevo usan la API de OpenAI y pueden generar costos por uso. Los PDF escaneados sin capa de texto requieren OCR previo.

## Configuración

| Variable | Para qué sirve |
| --- | --- |
| `OPENAI_API_KEY` | Clave de OpenAI para trabajar con tus propios PDFs. |
| `DEMO_MODE` | Activa la colección ficticia con `1` o el uso de PDFs propios con `0`. |
| `LLM_MODEL` | Sustituye el modelo de chat por defecto. |
| `EMBEDDING_MODEL` | Sustituye el modelo de embeddings por defecto. |
| `VSTORE_BACKEND` | Selecciona el almacén vectorial. La plantilla usa `chroma`. |
| `CORS_ORIGINS` | Orígenes permitidos por la API, separados por comas. |

Consulta [`.env.example`](.env.example) para ajustar la recuperación de fragmentos, los umbrales de evidencia y el tamaño del contexto.

## Arquitectura

```mermaid
flowchart TD
    Browser["Navegador"] --> Next["Next.js"]
    Next -->|"reescribe /api/*"| API["FastAPI"]
    API --> Core["Núcleo · orquestador, RAG, PDF y análisis"]
    Core --> Chroma["Chroma"]
    Core --> OpenAI["OpenAI"]
```

| Carpeta | Contenido |
| --- | --- |
| [`backend/`](backend/) | API FastAPI y configuración. |
| [`backend/core/`](backend/core/) | Orquestación, recuperación, extracción de texto, citas y análisis. |
| [`frontend/`](frontend/) | Interfaz Next.js, visor y pruebas de interfaz. |
| [`demo/`](demo/) | Colección ficticia, respuestas y análisis precalculado. |
| [`scripts/demo/`](scripts/demo/) | Scripts para preparar los datos de la demo. |
| [`tests/`](tests/) | Pruebas de Python. |

Con el backend iniciado, abre `/docs` en el puerto 8000 para explorar la API.

## Desarrollo local sin Docker

En una terminal, desde la raíz, instala y arranca el backend.

```sh
pip install -r requirements-dev.txt
uvicorn backend.main:app --reload
```

En otra terminal, desde la raíz, instala y arranca el frontend.

**Bash**

```bash
cd frontend
npm ci
BACKEND_URL=http://127.0.0.1:8000 npm run dev
```

**PowerShell**

```powershell
Set-Location frontend
npm ci
$env:BACKEND_URL = 'http://127.0.0.1:8000'
npm run dev
```

Abre <http://localhost:3000>.

## Pruebas

Ejecuta las pruebas de Python desde la raíz. `FAKE_LLM` sustituye las llamadas a OpenAI por respuestas y embeddings deterministas, sin red ni clave.

**Bash**

```bash
FAKE_LLM=1 pytest -q
```

**PowerShell**

```powershell
$env:FAKE_LLM = '1'
pytest -q
```

Desde `frontend/`, ejecuta los siguientes comandos. Playwright requiere Chromium y, por defecto, inicia el backend en modo demo y el frontend.

```sh
npm run lint
npm test -- --run
npx playwright test
```

CI ejecuta pytest, lint, las pruebas y la compilación del frontend, y Playwright con Chromium sin comparar capturas.

Para regenerar las capturas y el vídeo, ejecuta `npx playwright test -c playwright.capturas.config.ts` en `frontend/` con Chromium instalado. Luego, desde la raíz, ejecuta `python scripts/readme/generar_gif.py` con `ffmpeg` en el `PATH`.

## Limitaciones

- La extracción requiere una capa de texto en los PDFs. No hay OCR integrado.
- La aplicación carece de autenticación y de separación entre usuarios.
- Está pensada para uso local. El despliegue público queda fuera de su alcance.

## Licencia

MIT. Ver [LICENSE](LICENSE).
