# F3 · README definitivo: diseño

[Volver a los diseños](README.md) · [Plan](../plans/2026-11-30-f3-readme.md) · [Hoja de ruta](../../hoja-de-ruta.md)

Estado: **Aprobado** el 2026-11-30 por el propietario, con las respuestas a P1-P4 y el visto bueno a P5-P7 (§ 6).

Hoja de ruta, fila F3: «README definitivo con capturas nuevas y demo». Depende de F1 y F2, que ya están en `main`. Está terminada cuando el README está publicado en `main`.

## 1. Objetivo y audiencia

El README es la portada del repositorio público. En menos de un minuto de lectura debe responder qué es docsense, cómo se ve, cómo probarlo sin clave y cómo usarlo con PDFs propios.

| Lector | Qué busca | Dónde lo encuentra |
| --- | --- | --- |
| Quien evalúa el proyecto, por ejemplo para un portafolio | Qué hace, cómo se ve, calidad técnica | Resumen, GIF, capturas, arquitectura, pruebas |
| Quien quiere probarlo | Arrancar en minutos sin pagar nada | «Pruébalo con la demo» |
| Quien quiere usarlo o modificarlo | Configuración, desarrollo local, pruebas | «Con tus PDFs», «Desarrollo local», «Pruebas» |

**Reglas de contenido:**
- **Autoría y procedencia:** el README se lee como un proyecto propio y nuevo. No menciona otros proyectos de los que venga el código, ni herramientas o agentes usados para desarrollarlo. No enlaza ni menciona `docs/superpowers/`, `AGENTS.md`, `CLAUDE.md` ni carpetas privadas. Esos archivos siguen en el repo sin cambios (P2).
- **Datos sensibles:**
  - Ni claves, ni tokens, ni datos personales.
  - La única configuración que se muestra sale de `.env.example`.
  - El GIF y las capturas usan solo la colección ficticia de la demo («Ventisca Logística»).
- **Afirmaciones comprobables:** cada afirmación sobre una funcionalidad se comprueba en el código o en una prueba existente. Si algo no está en la interfaz actual, no se anuncia.
- **Idioma y formato:** español, como la interfaz (P7). UTF-8 sin BOM. Markdown compatible con GitHub, con enlaces relativos.

## 2. Estructura del README

Orden fijo. Entre paréntesis, la longitud orientativa.

1. **Título y una línea.** «docsense», seguido de «Chat con respuestas citadas sobre tus PDFs: cada cita abre el documento en la página exacta con el pasaje resaltado». Debajo, las insignias del workflow `CI` y de la licencia MIT.
2. **GIF principal.** `docs/img/flujo-cita.gif` (§ 3.4), en una línea propia, con este texto alternativo:

   > Animación de la demo: se elige una pregunta sugerida, llega la respuesta con citas numeradas y, al pulsar la cita 1, el PDF se abre en la página citada con el pasaje resaltado.
3. **Qué hace** (5 a 7 viñetas):
   - colecciones de PDFs;
   - chat con citas que abren el pasaje;
   - abstención cuando no hay evidencia;
   - resúmenes, comparaciones y clasificación desde el chat, si el código lo confirma;
   - pestaña Análisis (mapa de temas, similitud entre documentos, temas por documento, términos clave);
   - temas claro y oscuro, adaptado a móvil.
4. **Capturas** (tabla de 3 columnas): `cita-oscuro.png`, `analisis-claro.png` y `movil-cita.png`, cada una con un pie de una línea y su texto alternativo.
5. **Pruébalo con la demo** (4 a 6 pasos):
   1. Requisitos: Docker con Compose.
   2. `cp .env.example .env` (y la variante de PowerShell).
   3. Poner `DEMO_MODE=1`.
   4. `docker compose up --build`.
   5. Abrir <http://localhost:3000>.

   Dice qué incluye la demo: una colección de tres documentos ficticios, cuatro preguntas sugeridas con sus respuestas y el análisis precalculado. Aclara que **no necesita clave** y que en modo demo no se suben ni se borran archivos.
6. **Con tus PDFs:**
   - `DEMO_MODE=0` y `OPENAI_API_KEY` en `.env`, nunca en el repositorio.
   - Límites: hasta `MAX_FILES` PDFs por subida (5 por defecto) y PDFs con texto; los escaneados no se leen, porque no hay OCR.
   - Las preguntas y el análisis llaman a la API de OpenAI, con costo por uso.
7. **Configuración:** tabla corta con las variables que un usuario cambia, que son `OPENAI_API_KEY`, `DEMO_MODE`, `LLM_MODEL`, `EMBEDDING_MODEL`, `VSTORE_BACKEND` y `CORS_ORIGINS`. Las de ajuste del RAG se resumen en una línea que remite a `.env.example`.
8. **Arquitectura** (diagrama y 6 a 8 filas):
   - Un diagrama Mermaid: navegador → Next.js (que reescribe `/api/*`) → FastAPI → núcleo (orquestador, RAG, PDF, análisis) → Chroma, y el núcleo → OpenAI.
   - Una tabla de carpetas: `backend/`, `backend/core/`, `frontend/`, `demo/`, `scripts/demo/`, `tests/`.
   - La lista de endpoints solo si cabe en 8 líneas; si no, se remite a `/docs` de FastAPI.
9. **Desarrollo local sin Docker:**
   - backend con `pip install -r requirements-dev.txt` y `uvicorn backend.main:app --reload`;
   - frontend con `npm ci` y `npm run dev`, con `BACKEND_URL=http://127.0.0.1:8000` (lo usa `next.config.ts`).

   Comandos para bash y PowerShell donde difieran.
10. **Pruebas:**
    - `FAKE_LLM=1 pytest -q` (sin red ni clave);
    - en `frontend/`: `npm run lint`, `npm test -- --run` y `npx playwright test`, que levanta solo el backend en modo demo y el frontend;
    - qué corre en CI;
    - una línea sobre cómo regenerar las capturas y el GIF (§ 3), con lo que hace falta: Playwright con Chromium y `ffmpeg` en el `PATH`.
11. **Limitaciones** (3 a 5 viñetas): sin OCR, sin autenticación ni multiusuario, pensado para uso local y sin despliegue público.
12. **Licencia:** «MIT. Ver [LICENSE](LICENSE).» `LICENSE` lleva el texto MIT estándar con `Copyright (c) 2026 alesobDPL`, sin nombre real (P1).

**Qué no lleva el README:** historial de fases, nombres de encargos, hoja de ruta, créditos a herramientas de desarrollo, datos de contacto personales, y `samples/`, que sigue en el repo sin cambios (P3) pero no se menciona.

## 3. Capturas y GIF

### 3.1 Cómo se producen las capturas

Las capturas las produce un script de Playwright, no se hacen a mano. Así se pueden regenerar cuando cambie la interfaz.

- **Configuración:**
  - Se crea `frontend/playwright.capturas.config.ts`, que importa la configuración de `frontend/playwright.config.ts` y reutiliza sus `webServer`: backend con `DEMO_MODE=1`, `FAKE_LLM=1` y `DATA_DIR` temporal, y frontend con `npm run build && npm start`.
  - Cambia `testMatch` a `readme.capturas.ts` y define sus propios proyectos, en la tabla de abajo y en § 3.4.
- **Script:**
  - Se crea `frontend/e2e/readme.capturas.ts`. El nombre no termina en `.spec.ts`, así que la ejecución normal de Playwright no lo toma, pero `tsc` y `eslint` sí lo revisan.
  - Reutiliza los ayudantes de `e2e/fixtures/demo.ts` y `e2e/fixtures/analisis.ts`.
  - Guarda con `page.screenshot({ path })` en `docs/img/` (ruta calculada desde la raíz del repo), con `animations: "disabled"` y `caret: "hide"`, tras esperar a `document.fonts.ready`.
- **Comando:** `cd frontend && npx playwright test -c playwright.capturas.config.ts`.
- **Quién las ejecuta:** Claude, no Codex, porque el sandbox de Codex no tiene navegadores ni backend. Claude ejecuta el comando, revisa las imágenes y las commitea.
- **Datos:** solo la demo. Ningún PDF real ni nombre propio.

### 3.2 Lista de capturas

| Archivo | Pantalla | Estado | Viewport | Tema | Recorte |
| --- | --- | --- | --- | --- | --- |
| `docs/img/cita-oscuro.png` | Espacio de trabajo con el visor | Primera pregunta sugerida respondida y la cita 1 abierta con el pasaje resaltado (P6 y P11) | 1440×900 | oscuro | ventana |
| `docs/img/analisis-claro.png` | Análisis | Con datos (P16) en modo demo (P18, con el distintivo de demo en la barra, que es lo que ve quien levanta la demo), sin tooltip abierto | 1440×900 | claro | página completa |
| `docs/img/movil-cita.png` | Pestaña «Fuente» en móvil | Cita 1 abierta con el pasaje resaltado | 390×844 | oscuro | ventana |

- Factor de escala del dispositivo: 1.
- Cada PNG pesa menos de 600 KB. Si `analisis-claro.png` pasa de 600 KB o de 2600 px de alto, se recorta a la ventana y la captura muestra la parte superior.
- Si el propietario prefiere `<picture>` también en Análisis (P5), se añade `analisis-oscuro.png` con la misma especificación en tema oscuro.

### 3.3 Capturas antiguas

Las 9 imágenes actuales de `docs/img/` muestran la interfaz anterior, que ya no existe, y nada las enlaza. Claude las borra en la misma rama, junto con la incorporación de las nuevas.

### 3.4 GIF del flujo de cita

**Contenido** (unos 8 a 12 s, en bucle), sobre la colección de la demo:
1. Chat vacío con las preguntas sugeridas, 1 s.
2. Clic en la primera pregunta sugerida.
3. Esqueleto de «Buscando…».
4. Respuesta con chips de cita. Pausa de 2 s para leerla.
5. Clic en la cita 1.
6. El visor se abre en la página citada con el pasaje resaltado. Pausa de 3 s.

**Formato:**

| Parámetro | Valor |
| --- | --- |
| Archivo | `docs/img/flujo-cita.gif` |
| Tema | claro |
| Viewport de grabación | 1280×800, escritorio |
| Ancho del GIF | 960 px, alto proporcional (600 px) |
| Fotogramas | 10 por segundo |
| Duración | 12 s como máximo |
| Paleta | 128 colores, generada para el propio clip |
| Bucle | infinito |
| Peso | 4 MB como máximo; objetivo, 3 MB o menos |

- **Por qué en claro:** un GIF no cambia con el tema de GitHub. Uno por tema duplicaría el peso de la portada, y el claro se lee bien sobre los dos fondos.
- **Si pasa de 4 MB**, se baja primero a 8 fps, después a 96 colores y por último a 800 px de ancho, en ese orden.

**Grabación (Playwright, dentro del mismo script de capturas):**
- Un proyecto más en `playwright.capturas.config.ts`, `gif-light`, con `viewport` 1280×800, `colorScheme: "light"` y `video: { mode: "on", size: { width: 1280, height: 800 } }`. Los demás proyectos no graban vídeo.
- Una prueba en `readme.capturas.ts`, que solo corre en `gif-light`:
  - Abre la colección de la demo y espera a que se vean las preguntas sugeridas y las fuentes cargadas.
  - Anota el instante de inicio del clip, medido desde la creación de la página.
  - Hace el recorrido con pausas fijas (`page.waitForTimeout`), solo para el ritmo del clip; cada estado se espera además con un `expect` visible. Para que el cursor se vea donde se hace clic, se mueve el ratón con `page.mouse.move` en pasos antes de cada clic.
  - Anota el instante final.
  - Al cerrar, copia el `.webm` de Playwright a `frontend/test-results/readme/flujo-cita.webm` y escribe `flujo-cita.json` con `{inicio_s, fin_s}`. `test-results/` ya está ignorado por git.

**Ensamblado (`scripts/readme/generar_gif.py`, nuevo):**
- Python sin dependencias nuevas: solo biblioteca estándar y `subprocess`.
- Lee el `.webm` y el `.json` y llama a `ffmpeg` en dos pasadas: `palettegen` (`max_colors=128`, `stats_mode=diff`) y `paletteuse` (`dither=bayer:bayer_scale=5`, `diff_mode=rectangle`), con `-ss inicio_s -to fin_s`, `fps=10`, `scale=960:-1:flags=lanczos` y `-loop 0`.
- Escribe `docs/img/flujo-cita.gif` e imprime el peso. Sale con error si pasa de 4 MB.
- Si `ffmpeg` no está en el `PATH`, termina con un mensaje claro y sin descargar nada.
- Acepta `--fps`, `--colores` y `--ancho` para aplicar las reducciones de arriba sin tocar el código.

**Qué hace falta en la máquina:**

| Herramienta | Para qué | Estado en la máquina del propietario (comprobado el 2026-11-30) |
| --- | --- | --- |
| Chromium de Playwright | Grabar | instalado (`chromium-1255`, en la caché de Playwright) |
| `ffmpeg` con `palettegen`, `paletteuse`, decodificador VP8 y codificador GIF | Ensamblar | instalado: 9.0.2, `full_build`, vía winget, en el `PATH`; tiene los cuatro |
| Python 3.11 | Ejecutar el ensamblador | instalado |

No hace falta descargar nada. El `ffmpeg` que trae Playwright (`ffmpeg-1013`) es una compilación reducida para grabar vídeo y no se usa para el GIF.

**Comandos** (los ejecuta Claude):
1. `cd frontend && npx playwright test -c playwright.capturas.config.ts --project gif-light`
2. `python scripts/readme/generar_gif.py`

## 4. Verificación

**Automática** (nueva prueba `tests/test_readme.py`, sin red; corre en CI con el resto de pytest):

- Cada enlace o imagen relativa de `README.md`, en Markdown o en `<img>` / `<source srcset>`, apunta a un archivo que existe, incluido `LICENSE`.
- Cada imagen enlazada está en `docs/img/`. Los PNG pesan menos de 1 MB y los GIF, 4 MB como máximo.
- `README.md` no contiene nada con forma de clave (`sk-` seguido de 16 o más caracteres alfanuméricos).
- Cada variable de la tabla de configuración está en `.env.example` o es un campo de `backend/settings.py`.
- `LICENSE` existe, empieza por «MIT License» y su línea de copyright es `Copyright (c) 2026 alesobDPL`.

**Por Claude, al auditar e integrar:**

1. **Términos prohibidos:** búsqueda local, no commiteada, de los términos que no deben aparecer en el README, en `LICENSE` ni en los nombres de las imágenes: nombres de otros proyectos, herramientas de desarrollo y carpetas privadas. Sin coincidencias.
2. **Metadatos:** comprobar que los PNG no llevan bloques de texto (`tEXt`, `iTXt` o `zTXt`) y que el GIF no lleva extensiones de comentario con nombres o rutas personales.
3. **Clon limpio:**
   - Clonar la rama en una carpeta temporal y seguir «Pruébalo con la demo» al pie de la letra, con `OPENAI_API_KEY` vacía.
   - Comprobar `/healthz`, la portada en `:3000`, la colección de la demo, una cita que abre el pasaje y la pestaña Análisis.
   - Después, `docker compose down -v`.
4. **Comandos del README:** ejecutar tal cual cada comando de «Desarrollo local» y «Pruebas» y anotar el resultado en el encargo.
5. **Render:** previsualizar el README en el panel del navegador o con el render de Markdown de GitHub, comprobando:
   - que las imágenes y el GIF se ven y el GIF se repite;
   - que el diagrama Mermaid se dibuja;
   - que no hay scroll horizontal a 390 px.
6. **Revisión visual:**
   - de las 3 capturas: legibles, sin datos reales y sin estados intermedios no buscados (esqueletos, tooltips);
   - del GIF, fotograma a fotograma en los puntos clave: el recorrido completo, las pausas legibles, el pasaje resaltado visible al final y sin bandas de color graves en la paleta.

## 5. Fuera de alcance

- Despliegue público y demo en línea (fuera del MVP según la hoja de ruta).
- Capturas de referencia de Linux para el job `e2e` de CI.
- Cambios de interfaz o de backend: si al redactar el README aparece un fallo, se anota y no se corrige en F3.
- Retirar o mover `AGENTS.md`, `CLAUDE.md`, `docs/superpowers/` o `samples/`: se quedan como están (P2 y P3).
- Un GIF en tema oscuro y vídeo en formato MP4.

## 6. Preguntas para el propietario

| Id | Pregunta | Respuesta o recomendación | Estado |
| --- | --- | --- | --- |
| P1 | Licencia y titular | MIT, con `alesobDPL` como titular y sin nombre real; el archivo `LICENSE` entra en E30 | Respondida el 2026-11-30 |
| P2 | `AGENTS.md`, `CLAUDE.md` y `docs/superpowers/` en el repo público | Se quedan en el repo. El README no los enlaza ni los menciona | Respondida el 2026-11-30 |
| P3 | `samples/` | Se queda como está, sin `git rm`. El README no lo menciona | Respondida el 2026-11-30 |
| P4 | GIF del flujo de cita | Sí: `docs/img/flujo-cita.gif`, según § 3.4 | Respondida el 2026-11-30 |
| P5 | ¿La captura de Análisis también cambia con el tema (`<picture>`)? | Recomendación: no, para no duplicar peso | Aprobado 2026-11-30 |
| P6 | ¿Se actualiza `docs/arquitectura/README.md`, que aún describe la interfaz anterior? | Recomendación: sí, lo hace Claude en T2, porque es documentación pública desactualizada | Aprobado 2026-11-30 |
| P7 | ¿El README es solo en español o con un resumen en inglés? | Recomendación: solo en español, como la interfaz | Aprobado 2026-11-30 |
