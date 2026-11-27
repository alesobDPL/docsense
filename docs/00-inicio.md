# docsense

Chat con respuestas citadas sobre colecciones de PDFs: preguntas, resúmenes, comparaciones y clasificación por temas.

## Estado actual · actualizado 2026-11-27

- **Fase:** implementación
- **Funcionalidad activa:** F1 · espacio de trabajo con citas navegables (spec: [Aprobado 2026-11-26](superpowers/specs/2026-11-26-interfaz-citas-analisis-design.md) · plan: [Aprobado 2026-11-27](superpowers/plans/2026-11-26-f1-interfaz-citas.md) · rama: `feat/interfaz-citas`)
- **Lote en curso:** 1 (backend de archivos y citas), de 6. Lote 0 integrado.
- **Último avance:** E3, E4 y E5 entregados por Codex y auditados; E4 y E5 aceptados. Ninguna tarea de Codex en curso.
- **Bloqueos:** falta el OK del propietario sobre E3.
- **Siguiente paso:** el propietario acepta o devuelve E3 → Sonnet integra el lote 1 y corre las pruebas del conjunto.
- **Última bitácora:** lote 1 entregado (2026-11-27, privada).

| Encargo | Lote | Estado | Siguiente paso |
| --- | --- | --- | --- |
| E1 · contratos del backend | 0 | integrado | ninguno |
| E2 · esqueleto del frontend | 0 | integrado | ninguno |
| E3 · archivos y colecciones | 1 | entregado, auditado | propietario: aceptar o devolver |
| E4 · citas y pasaje | 1 | aceptado | integrar con el lote 1 |
| E5 · marcadores y `citations` | 1 | aceptado | integrar con el lote 1 |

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
