# docsense

Chat con respuestas citadas sobre colecciones de PDFs: preguntas, resúmenes, comparaciones y clasificación por temas.

## Estado actual · actualizado 2026-11-30

- **Fase:** implementación
- **Funcionalidad activa:** F2 · pestaña Análisis (spec: [diseño](superpowers/specs/2026-11-26-interfaz-citas-analisis-design.md) y [complemento](superpowers/specs/2026-11-29-f2-analisis-complemento-design.md), Aprobados 2026-11-29 · plan: [Aprobado 2026-11-29](superpowers/plans/2026-11-29-f2-analisis.md) · rama: `feat/analisis`). F1 está terminada y en `main` (`164347c`, empujado y con CI verde el 2026-11-29).
- **Lote en curso:** lote 3 de F2 (demo del análisis y página `/c/[coleccion]/analisis`): E24 y E25 entregados y auditados, a la espera de la aceptación del propietario. Los lotes 0, 1 y 2 están integrados en `feat/analisis`.
- **Último avance:** E24 (fuentes ampliadas a 12 páginas, `analytics.json` de la demo) y E25 (página de Análisis) entregados; sus pruebas, el build y Playwright pasan. La analítica de la demo generada con el modo falso no tiene valor: se regenerará con datos reales al cerrar F2.
- **Bloqueos:** ninguno. Pendientes: capturas de Linux para CI (el job `e2e` corre con `--ignore-snapshots`) y una barra del visor que se parte en dos filas en paneles estrechos.
- **Siguiente paso:** el propietario decide la aceptación de E24 y E25; después, lote 4 (accesibilidad, teclado y revisión final).
- **Última bitácora:** lote 0 de F2 integrado (2026-11-30, privada).

| Encargo | Lote | Estado | Siguiente paso |
| --- | --- | --- | --- |
| E1 · contratos del backend | 0 | integrado | ninguno |
| E2 · esqueleto del frontend | 0 | integrado | ninguno |
| E3 · archivos y colecciones | 1 | integrado | ninguno |
| E4 · citas y pasaje | 1 | integrado | ninguno |
| E5 · marcadores y `citations` | 1 | integrado | ninguno |
| E6 · cliente de la API y hooks | 2 | integrado | ninguno |
| E7 · barra superior y fuentes | 2 | integrado | ninguno |
| E8 · chat con citas | 2 | integrado | ninguno |
| E9 · visor de PDF | 3 | integrado | ninguno |
| E10 · modo demo en el backend | 3 | integrado | ninguno |
| E11 · contenido de la demo | 3 | integrado | ninguno |
| E12 · mensajes de error | 4 | integrado | ninguno |
| E13 · espacio de trabajo | 4 | integrado | ninguno |
| E14 · Docker sin Streamlit | 4 | integrado | ninguno |
| E15 · pruebas de extremo a extremo | 5 | integrado | ninguno |
| E16 · corrección de CI y configuración | 6 | integrado | ninguno |
| E17 · contratos del backend de Análisis | F2 · 0 | integrado | ninguno |
| E18 · contratos del frontend de Análisis | F2 · 0 | integrado | ninguno |
| E19 · cálculo del análisis | F2 · 1 | integrado | ninguno |
| E20 · cifras, leyenda y términos clave | F2 · 1 | integrado | ninguno |
| E21 · mapa de temas y tooltip | F2 · 1 | integrado | ninguno |
| E22 · caché y nombres de temas | F2 · 2 | integrado | ninguno |
| E23 · mapa de calor y tabla por documento | F2 · 2 | integrado | ninguno |
| E24 · demo del análisis | F2 · 3 | entregado | aceptar (propietario) |
| E25 · página de Análisis | F2 · 3 | entregado | aceptar (propietario) |

<!-- Fases: descubrimiento | diseño | plan | implementación | revisión | despliegue.
     Este bloque es el índice; el detalle de cada encargo vive en su Seguimiento (docs/privado/encargos/).
     Mantenerlo en unas 20 líneas. Repo público: si es público, sin datos sensibles aquí. -->

## Mapa de la documentación

| Carpeta | Contenido | ¿Va a GitHub? |
| --- | --- | --- |
| [hoja-de-ruta.md](hoja-de-ruta.md) | Funcionalidades en orden, con su estado: cuánto falta para terminar | Sí |
| [arquitectura/](arquitectura/README.md) | Visión general, convenciones y [criterios de desarrollo](arquitectura/criterios-desarrollo.md) | Sí |
| [decisiones/](decisiones/README.md) | Un ADR por decisión de arquitectura | Sí |
| [superpowers/specs/](superpowers/specs/README.md) | Diseños (brainstorming) | Sí |
| [superpowers/plans/](superpowers/plans/README.md) | Planes de implementación con lotes (writing-plans) | Sí |
| [privado/](privado/README.md) | Bitácora, encargos y sus ejecuciones, pruebas, infraestructura y producto | No: repo git propio |

## Estado de las decisiones

- **Pendiente:** no hay decisión; no usarla como requisito.
- **Propuesto:** alternativa presentada, sin aprobación.
- **Aprobado:** acuerdo explícito del propietario, con fecha y contexto.
