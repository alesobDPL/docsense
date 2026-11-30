import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# Los módulos heredados leen sus opciones desde el entorno.
load_dotenv()

from backend import demo
from backend.core import vectorstore
from backend.core.llm import require_llm_enabled
from backend.errores import ApiError, LlmDisabledError
from backend.routers import analytics, chat, collections, debug, herramientas, ingest
from backend.schemas import ErrorOut
from backend.settings import get_settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    print(f"[startup] VSTORE_BACKEND={vectorstore.BACKEND}")
    if get_settings().demo_mode:
        demo.load_demo(Path(os.environ.get("DEMO_DIR", demo.DEMO_DIR)))
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "DELETE"],
        allow_headers=["Content-Type"],
    )

    @app.exception_handler(ApiError)
    async def handle_api_error(request: Request, error: ApiError) -> JSONResponse:
        body = ErrorOut(code=error.code, message=error.message)
        return JSONResponse(status_code=error.status, content=body.model_dump())

    @app.exception_handler(LlmDisabledError)
    async def handle_disabled_llm(request: Request, error: LlmDisabledError) -> JSONResponse:
        return await handle_api_error(request, ApiError(403, "demo_read_only", str(error)))

    for router in (collections, ingest, chat, debug, analytics):
        app.include_router(router.router)
    # Estas herramientas capturan excepciones del modelo dentro de sus handlers.
    app.include_router(herramientas.router, dependencies=[Depends(require_llm_enabled)])

    return app


app = create_app()
