# docsense

Chat con respuestas citadas sobre colecciones de PDFs: preguntas, resúmenes, comparaciones y clasificación por temas.

## Estado actual · actualizado 2026-11-27

- **Fase:** implementación
- **Funcionalidad activa:** F1 · espacio de trabajo con citas navegables (spec: [Aprobado 2026-11-26](superpowers/specs/2026-11-26-interfaz-citas-analisis-design.md) · plan: [Aprobado 2026-11-27](superpowers/plans/2026-11-26-f1-interfaz-citas.md) · rama: `feat/interfaz-citas`)
- **Lote en curso:** lote 4 (páginas y Docker) redactado y listo para lanzar; lotes 0, 1, 2 y 3 integrados.
- **Último avance:** E9 (visor de PDF) y E11 (contenido de la demo) integrados en `feat/interfaz-citas`; pruebas del conjunto OK (backend, frontend, lint, tipos y build). Los PDF de la demo se tratan como binarios.
- **Bloqueos:** ninguno.
- **Siguiente paso:** lanzar los tres encargos del lote 4 (E12 mensajes de error, E13 espacio de trabajo, E14 Docker sin Streamlit); luego el lote 5 (Playwright).
- **Última bitácora:** lote 3 integrado (2026-11-27, privada).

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
| E12 · mensajes de error | 4 | listo | lanzar a Codex |
| E13 · espacio de trabajo | 4 | listo | lanzar a Codex |
| E14 · Docker sin Streamlit | 4 | listo | lanzar a Codex |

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
