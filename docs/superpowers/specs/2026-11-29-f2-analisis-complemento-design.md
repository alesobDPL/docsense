# F2 · Pestaña Análisis: complemento del diseño

[Volver a los diseños](README.md) · [Diseño base](2026-11-26-interfaz-citas-analisis-design.md) · [Plan](../plans/2026-11-29-f2-analisis.md) · [Hoja de ruta](../../hoja-de-ruta.md)

Estado: **Aprobado** el 2026-11-29.

Este documento no reemplaza al [diseño base](2026-11-26-interfaz-citas-analisis-design.md) (Aprobado el 2026-11-26). Lo completa en los puntos que F2 necesita y que el diseño base deja abiertos. Si algo choca, manda el diseño base, salvo en los puntos marcados **Cambia el diseño base**, que necesitan el sí del propietario.

Secciones del diseño base que siguen vigentes sin cambios: § Análisis (cálculo, caché y respuesta), § Paleta de datos, § Componentes (Análisis), § Pantallas clave P14 a P18, § Viewports, § Accesibilidad y § Pruebas.

## 1. Nombres de colección (hallazgo N1 de la revisión de F1)

Hoy `/ingest` acepta un nombre con `/`. Después, `GET /collections/{c}/docs`, el PDF y `DELETE` responden 404, porque la ruta no admite `/` en ese segmento.

**Regla:** un nombre de colección válido cumple todo esto, después de normalizarlo con NFKC y quitar los espacios de los extremos:

- tiene de 1 a 80 caracteres;
- no contiene `/`, `\` ni caracteres de control (U+0000 a U+001F y U+007F);
- no es `.` ni `..`.

**Dónde se aplica:**

- **Backend:** `/ingest` valida el nombre antes de leer los archivos y usa el nombre normalizado. Si no es válido, responde 400 `invalid_collection`.
- **Interfaz:** «Nueva colección» valida con la misma regla antes de crear la colección y muestra el motivo junto al campo, sin enviar nada.
- Las colecciones antiguas con nombres inválidos siguen en la lista, pero no se pueden abrir desde la interfaz. Esto no se migra: es un caso local y raro, y se documenta en el README de F3.

## 2. Contrato del endpoint de análisis

`GET /collections/{c}/analytics?refresh=0|1` devuelve `AnalyticsOut`, con los campos del diseño base. Este documento fija lo que el diseño base deja abierto:

- **`reason`:** es un código, no un texto. Vale `"min_docs"`, `"min_chunks"` o `null`. La interfaz lo traduce con `textos.ts`.
- **`stats` con datos insuficientes:** con `status: "insufficient"`, `stats` trae igual las cifras reales y `topics`, `docs`, `points` y `similarity` vienen vacíos.
- **`stats.words`:** es la suma de las palabras de cada fragmento. Las páginas largas se parten con solape, así que la cifra es aproximada. La interfaz la muestra redondeada, sin decimales.
- **Orden e identificadores:**
  - Los temas se numeran por tamaño, de mayor a menor: el tema `0` es el más grande, y `color_slot` vale `id` si `id < 3` y `null` en otro caso.
  - `docs` y `similarity.doc_ids` siguen el mismo orden: por título y, si hay empate, por `doc_id`.
  - `topic_mix` lista solo los temas con proporción mayor que 0, ordenados por `topic`.
- **Redondeo:** los pesos, proporciones, similitudes y coordenadas se redondean a 4 decimales.
- **Determinismo:** la misma colección produce siempre la misma respuesta, salvo `computed_at` y los nombres que da el modelo.
  - `random_state=0` en KMeans, silhouette y el muestreo.
  - Silhouette se calcula con una muestra de hasta 2.000 fragmentos.
- **Nombres de los temas:**
  - Se hace una sola llamada al modelo por colección. Se le pide JSON `{"temas": [{"id": 0, "nombre": "…"}]}`.
  - Si la respuesta no es JSON válido, falta un tema o un nombre tiene más de 4 palabras, ese tema usa el nombre de respaldo.
  - El nombre de respaldo son los dos términos más fuertes, unidos con « y » y con la primera letra en mayúscula, por ejemplo «Cifrado y claves».
  - Con `FAKE_LLM=1` no se llama al modelo: todos los temas usan el nombre de respaldo.
- **Caché:**
  - El archivo va en `DATA_DIR/analytics/<sha1(nombre)[:16]>.json`, con la misma regla que los PDFs guardados (**precisa** el `<col>.json` del diseño base, para que cualquier nombre válido sirva como nombre de archivo).
  - Se escribe de forma atómica.
  - Un resultado `insufficient` no se guarda.
  - `DELETE /collections/{c}` borra también este archivo.
- **Sin clave de OpenAI:**
  - Si la huella coincide con la caché, se sirve la caché aunque falte la clave, porque no hace falta el modelo.
  - Calcular, incluido `refresh=1`, exige la clave: sin ella responde 503 `missing_api_key`, como dice el diseño base.
  - Con datos insuficientes responde `insufficient` aunque falte la clave.
- **Errores:** un fallo inesperado del cálculo responde 500 `analytics_failed`. Un fallo al nombrar los temas no es un error: se usa el nombre de respaldo.

### Códigos de error nuevos

| Código | HTTP | Cuándo |
| --- | --- | --- |
| `invalid_collection` | 400 | El nombre de la colección no cumple la regla del § 1 |
| `analytics_failed` | 500 | Falla el cálculo del análisis |
| `invalid_request` | 400 | `/debug/retrieval` recibe campos vacíos o `k` fuera de 1 a 20 |

## 3. Modo demo

- `demo/analytics.json` contiene un `AnalyticsOut` de la colección de demo y se carga al arrancar, junto con `collection.json`.
- En modo demo, el endpoint sirve ese archivo e ignora `refresh`. Nunca calcula ni llama al modelo.
  - Para otra colección, responde `insufficient` con `reason: "min_docs"` y `stats` en cero.
  - Si falta el archivo, responde `insufficient` con las cifras de la colección de demo.
- La interfaz oculta «Recalcular» en modo demo. El subtítulo dice «N fragmentos · precalculado (demo)», como en el boceto.
- **Tamaño de la demo:** hoy la demo tiene 3 documentos y 9 fragmentos, por debajo del mínimo de 20. Con eso, P16 no se podría ver en la demo. Ver la pregunta abierta 1.

## 4. La pestaña, pantalla por pantalla

**Ruta:** `/c/[coleccion]/analisis`. `AppHeader` muestra la pestaña Análisis activa. En móvil, las pestañas Chat y Análisis siguen en la barra superior; no hay pestañas internas.

**Cabecera de la pestaña:**

- título «Análisis de la colección»;
- subtítulo «N fragmentos · calculado el <fecha>», o «· precalculado (demo)» en la demo;
- a la derecha, el selector «Resaltar: todos los documentos» y el botón «Recalcular».

**Contenido con datos (P16), en orden de lectura:**

1. Cuatro `StatTile`: Documentos (solo la cifra, p. ej. «3»; ajustado en E29: `max_files` es un límite por subida, no un tope de la colección), Páginas, Fragmentos y Palabras (ver la pregunta abierta 4).
2. `TopicMap` con `Legend` debajo, y `SimilarityHeatmap`.
3. `DocTopicTable` y `KeyTerms`.

**Interacciones:**

- **Leyenda:** cada tema es un botón con `aria-pressed`. Al desactivarlo, sus puntos desaparecen del mapa y sus barras quedan atenuadas en la tabla. Los colores no cambian. Debe quedar al menos un tema activo: el último no se puede desactivar.
- **Resaltar documento:** atenúa en el mapa los puntos de los otros documentos y marca su fila y su columna en el mapa de calor.
- **Punto del mapa:**
  - Al pasar el cursor o enfocarlo, `ChartTooltip` muestra el documento, la página y el tema.
  - Al hacer clic o pulsar Enter, el punto queda fijado y el tooltip ofrece «Abrir en el chat», que lleva a `/c/<c>?doc=<doc_id>&page=<page>` y abre el visor en esa página.
  - Escape suelta el punto fijado.
  - Los puntos se recorren con Tab en el orden de `points`. Con más de 300 puntos, solo entra en el orden de tabulación el grupo del mapa, y las flechas recorren los puntos.
- **`KeyTerms`:** una píldora por tema (los de `color_slot` y los demás bajo «Otros» en un menú). Muestra los 8 términos del tema elegido con barras de peso.
- **«Ver como tabla»:** cambia el gráfico por una tabla con los mismos datos, en el mismo lugar, y el botón pasa a «Ver como gráfico».
- **Fuera de alcance de F2:** el botón «Comparar en el chat» del boceto queda fuera de F2: necesita precargar una pregunta en el chat, y eso no existe todavía.

**Estados:**

| # | Estado | Cuándo | Qué se ve |
| --- | --- | --- | --- |
| P14 | Datos insuficientes | `status: "insufficient"` | `EmptyState` con el motivo («Hacen falta al menos 2 documentos» o «Hacen falta al menos 20 fragmentos; ahora hay N») y un enlace «Subir más PDFs» al chat de la colección. Sin «Recalcular». |
| P15 | Calculando | La primera carga o «Recalcular» en curso | Esqueletos de las cuatro cifras y de las cuatro vistas, con «Agrupando N fragmentos…» (N sale de la lista de colecciones). «Recalcular» deshabilitado. Si ya había datos, se ven atenuados detrás de una barra de progreso fina, en lugar de esqueletos. |
| P16 | Con datos | `status: "ok"` | Como arriba |
| P17a | Error sin datos previos | La carga falla | `ErrorBanner` con el mensaje del código y «Reintentar» |
| P17b | Error con datos previos | «Recalcular» falla | `ErrorBanner` «No se pudo recalcular. Se muestra el análisis del <fecha>.» con «Reintentar», y debajo los datos anteriores |
| P18 | Demo | `DEMO_MODE=1` | Distintivo en la barra, sin «Recalcular», subtítulo «precalculado (demo)» |

Con 503 `missing_api_key`, P17 usa el mensaje de `textos.errores.missing_api_key`, igual que el chat.

**Viewports**, además de lo que dice el diseño base:

| Viewport | Cifras | Mapa y mapa de calor | Tabla y términos |
| --- | --- | --- | --- |
| Escritorio, 1440 × 900 | 4 en una fila | En una fila, proporción 1,55 : 1 | En una fila, proporción 1,55 : 1 |
| Tableta, 1024 × 768 | 4 en una fila | El mapa ocupa el ancho; el mapa de calor va debajo, también a todo el ancho | Una debajo de la otra |
| Móvil, 390 × 844 | 2 por fila | El mapa a todo el ancho, con altura de 280 px; el mapa de calor se desplaza en horizontal dentro de su tarjeta | La tabla cambia a una tarjeta por documento; los términos van debajo |

- En móvil, el tooltip fijado se abre como hoja inferior en lugar de flotar, para que «Abrir en el chat» mida al menos 44 × 44 px.

## 5. Escalas y colores

- **Tokens nuevos:** se añaden en `globals.css`, en claro y oscuro, con los valores del diseño base.
  - `--tema-1`, `--tema-2` y `--tema-3`.
  - `--otros-anillo` y `--otros-barra`.
  - `--calor-1` a `--calor-13`: la rampa del boceto. En oscuro va invertida, de modo que `--calor-13` es siempre la mayor similitud.
  - `--calor-tinta-baja` y `--calor-tinta-alta`: el texto sobre los pasos 1 a 6 y 7 a 13.
- **Rampa del mapa de calor:** el dominio es fijo, de 0,2 a 0,8, como la escala del boceto.
  - Un valor de 0,2 o menos va al paso 1 y uno de 0,8 o más al paso 13; en medio, la escala es lineal y se redondea.
  - La diagonal muestra «—» con el fondo de `--side`.
  - La escala se dibuja bajo la cuadrícula con «0,2» y «0,8».
- **Escalas de los gráficos:** escala lineal propia en `frontend/lib/graficos/escala.ts`, sin dependencias nuevas. **Cambia el diseño base**, que nombra `d3-scale`. Motivo: solo hacen falta dos escalas lineales (coordenadas del mapa y ancho de barras), y así se evita una dependencia. Ver la pregunta abierta 3.

## 6. Endurecimiento que entra en F2

- **CORS (hallazgo N3):** `allow_credentials=False`, `allow_methods=["GET", "POST", "DELETE"]` y `allow_headers=["Content-Type"]`. El frontend llama al backend por el reenvío `/api/*` del mismo origen, así que CORS solo afecta a otros orígenes, y ninguno necesita credenciales.
- **`/debug/retrieval` (hallazgo N4):**
  - Sigue siendo `POST` con cuerpo JSON. **Cambia el diseño base**, que dice `GET`: la pregunta puede ser larga y no debe ir en la URL.
  - Valida `collection` y `question` no vacíos y `k` entero de 1 a 20. Si no, responde 400 `invalid_request` con el cuerpo `{code, message}`, en vez de `HTTPException`.
  - En modo demo responde 403 `demo_read_only`, como ya pasa al llamar a los embeddings.
- **Límite de tamaño de subida (hallazgo N2):** se difiere y queda como requisito previo a cualquier despliegue público fuera del modo demo. Motivos:
  - F2 no despliega nada.
  - En modo demo, `/ingest` responde 403 antes de leer el cuerpo.
  - En uso local, el único que sube archivos es el dueño de la clave.
  - Hacerlo bien exige un límite antes de que FastAPI lea el formulario (por `Content-Length` o en el proxy), lo que es infraestructura de despliegue y no de esta pestaña.
  - Ver la pregunta abierta 2.

## 7. Preguntas abiertas para el propietario

1. **Tamaño de la demo.** Con 9 fragmentos, la demo no llega al mínimo de 20 y P16 no se vería en la demo pública. Propuesta: ampliar los textos de `demo/fuentes/` a unas 12 páginas cortas por documento (unos 36 fragmentos), regenerar los PDFs y volver a capturar `collection.json`, las 4 respuestas del chat y `analytics.json`. Las capturas de Playwright del chat pueden cambiar.
2. **Límite de subida.** Propuesta: diferirlo como requisito previo a un despliegue público fuera del modo demo (§ 6).
3. **`d3-scale`.** Propuesta: escala lineal propia en lugar de la dependencia (§ 5).
4. **Cuarta cifra.** El diseño base dice «palabras» y el boceto muestra «Temas detectados» con la silueta. Propuesta: «Palabras», como el texto aprobado. El número de temas ya se ve en la leyenda, y la silueta no está en la respuesta.
