# docsense

Chat con respuestas citadas sobre colecciones de PDFs: preguntas, resúmenes, comparaciones y clasificación por temas.

## Estado actual · actualizado 2026-11-30

- **Fase:** implementación
- **Funcionalidad activa:** ninguna; la hoja de ruta (F0 a F3) está completa. F3 · README definitivo está en `main` (`b5c2328`, empujado el 2026-11-30). F2 · pestaña Análisis, en `main` (`4076e0c`); F1, en `main` (`164347c`). Ajustes menores de la revisión de F3 en la rama `feat/ajustes-readme`, sin llegar aún a `main`.
- **Lote en curso:** ninguno.
- **Último avance:** E31 integrado en `feat/ajustes-readme`: el temporal del GIF ya no cae en `docs/img/`, el comentario de la grabación explica la espera del chat y el spec de F3 anota el estado de la demo en la captura de Análisis; pytest 178 OK.
- **Bloqueos:** ninguno. Pendientes: capturas de Linux para CI (el job `e2e` corre con `--ignore-snapshots`) y una barra del visor que se parte en dos filas en paneles estrechos.
- **Siguiente paso:** merge de `feat/ajustes-readme` a `main` y push, con el sí del propietario; después, decidir si se abre una nueva funcionalidad o se cierra el proyecto.
- **Última bitácora:** F3 en main (2026-11-30, privada).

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
| E24 · demo del análisis | F2 · 3 | integrado | ninguno |
| E25 · página de Análisis | F2 · 3 | integrado | ninguno |
| E26 · términos comunes y nombres de respaldo | F2 · 4 | integrado | ninguno |
| E27 · ajustes de accesibilidad y estados | F2 · 4 | integrado | ninguno |
| E28 · pruebas de interfaz de Análisis | F2 · 4 | integrado | ninguno |
| E29 · ajustes de la revisión final de F2 | F2 · 5 | integrado | ninguno |
| E30 · README, licencia y herramientas de captura | F3 · 1 | integrado | ninguno |
| E31 · temporal del GIF y comentario de la grabación | F3 · 2 | integrado | merge a `main` |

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
