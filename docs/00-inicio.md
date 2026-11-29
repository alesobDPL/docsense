# docsense

Chat con respuestas citadas sobre colecciones de PDFs: preguntas, resúmenes, comparaciones y clasificación por temas.

## Estado actual · actualizado 2026-11-29

- **Fase:** implementación
- **Funcionalidad activa:** F1 · espacio de trabajo con citas navegables (spec: [Aprobado 2026-11-26](superpowers/specs/2026-11-26-interfaz-citas-analisis-design.md) · plan: [Aprobado 2026-11-27](superpowers/plans/2026-11-26-f1-interfaz-citas.md) · rama: `feat/interfaz-citas`)
- **Lote en curso:** lotes 0 a 6 integrados; la revisión final de la rama ya se hizo y su corrección (E16) está integrada.
- **Último avance:** E16 (corrección de CI y ajustes de configuración) integrado en `feat/interfaz-citas`: el job `test` de CI instala las dependencias de pruebas, `.dockerignore` deja fuera los `.env*`, hay una sección de arranque en el README y las pruebas del backend fijan el modo demo apagado. 98 pruebas del backend pasan.
- **Bloqueos:** ninguno. Pendientes: capturas de Linux para CI (el job `e2e` corre con `--ignore-snapshots`; el primer CI de GitHub, 2026-11-29, pasó en `test`, `frontend` y `e2e`) y una barra del visor que se parte en dos filas en paneles estrechos.
- **Siguiente paso:** plan de F2 (pestaña Análisis). `main` está en `164347c` y se empujó a GitHub el 2026-11-29.
- **Última bitácora:** lote 6 integrado (2026-11-29, privada).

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
