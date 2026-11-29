# Docsense

Chat sobre tus PDFs con respuestas citadas: resúmenes, comparaciones y clasificación por temas.

> En desarrollo. Pronto, documentación completa.

## Arranque

1. Necesitas Docker con Compose.
2. Copia el archivo de configuración con `cp .env.example .env` (en PowerShell, `Copy-Item .env.example .env`).
3. Ejecuta `docker compose up --build`.
4. Abre <http://localhost:3000>.

Con `DEMO_MODE=1` en `.env`, la aplicación responde con contenido de ejemplo preparado y no permite subir ni borrar archivos.

Para usar tus propios PDFs, deja `DEMO_MODE=0` y escribe tu `OPENAI_API_KEY` en `.env`.
