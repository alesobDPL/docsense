# Colección de Ventisca Logística

Desde la raíz del repositorio, instala las dependencias de desarrollo de `requirements-dev.txt`. Ahí se incluye `reportlab`, que usa el generador de PDF.

1. Ejecuta `python scripts/demo/generar_pdfs.py`. Cada fuente de `demo/fuentes/` tiene un título, un pie en una cita Markdown y una sección `##` por página. El generador guarda los PDF en `demo/files/` con el identificador calculado a partir de sus bytes y retira los PDF obsoletos.
2. Define `FAKE_LLM=1` en tu entorno (en PowerShell, `$env:FAKE_LLM='1'`) y ejecuta `python scripts/demo/capturar.py`. El script indexa esos documentos en una carpeta temporal y hace las cuatro preguntas sugeridas al backend local. Guarda la colección con sus fragmentos y embeddings en `demo/collection.json` y las respuestas con sus citas en `demo/chat/`. Después guarda el análisis validado de la colección en `demo/analytics.json`.

La captura de prueba es reproducible y funciona sin clave. Para la captura real, el propietario desactiva `FAKE_LLM`, configura su propia `OPENAI_API_KEY` en `.env` y ejecuta `python scripts/demo/capturar.py --real`. Esa ejecución cuesta centavos, nombra los temas del análisis con el modelo y reemplaza los JSON de prueba con los resultados obtenidos.
