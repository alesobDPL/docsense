# Hoja de ruta · docsense

[Volver al inicio](00-inicio.md)

Estado: **Aprobado** el 2026-11-27. Dice **qué** se construye y en qué orden, sin detalle de implementación: cada funcionalidad tiene su propio spec y plan justo antes de implementarse.

## Funcionalidades

| # | Funcionalidad | Depende de | Terminada cuando | Estado | Spec · Plan · Rama |
| --- | --- | --- | --- | --- | --- |
| F0 | MVP: ingesta de hasta 5 PDFs, chat con citas y guardrails, resúmenes, comparación por pares y global, clasificación por temas, Docker y CI | — | Ya funciona: `docker compose up` levanta todo y las pruebas pasan | en main | — · — · `main` |
| F1 | Espacio de trabajo nuevo en Next.js con citas navegables: la cita abre el PDF en la página citada con el pasaje resaltado; temas claro y oscuro; Streamlit se retira | F0 | Clic en una cita abre la página y marca el pasaje; pantallas clave aprobadas por el propietario en escritorio, tableta y móvil, en ambos temas; `docker compose up` levanta la interfaz nueva | en main | [Spec](superpowers/specs/2026-11-26-interfaz-citas-analisis-design.md) · [Plan](superpowers/plans/2026-11-26-f1-interfaz-citas.md) · `main` (164347c) |
| F2 | Pestaña Análisis: mapa de temas, mapa de calor de similitud, estadísticas por documento y términos clave | F1 | Las cuatro vistas con datos reales y sus estados, en los tres viewports y ambos temas, aprobadas por el propietario | en main (`4076e0c`, 2026-11-30) | [Spec](superpowers/specs/2026-11-26-interfaz-citas-analisis-design.md) · [Complemento](superpowers/specs/2026-11-29-f2-analisis-complemento-design.md) · [Plan](superpowers/plans/2026-11-29-f2-analisis.md) · — |
| F3 | README definitivo con capturas nuevas y demo | F1, F2 | README publicado en `main` | en main (`b5c2328`, 2026-11-30) | [Spec](superpowers/specs/2026-11-30-f3-readme-design.md) · [Plan](superpowers/plans/2026-11-30-f3-readme.md) · — |

<!-- Estados: pendiente | diseño | plan propuesto | plan | en curso | integrada | en main | descartada.
     "integrada": todos sus lotes están en la rama de la funcionalidad; "en main": solo tras el merge autorizado.
     Una funcionalidad activa a la vez (diseño, plan o en curso), salvo que el propietario apruebe otra cosa.
     Claude actualiza el Estado y los enlaces al cambiar de fase. -->

En el brainstorming del 2026-11-26 se decidió hacer F1 antes que F2, con un solo spec para ambas y un plan para cada una.

## Fuera del MVP

- Deuda técnica de [arquitectura](arquitectura/README.md#deuda-técnica-conocida): entra en F1 o F2 solo si su spec lo pide.
- OCR para PDFs escaneados, reordenamiento con cross-encoder, autenticación, despliegue público.
