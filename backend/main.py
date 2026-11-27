from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# Los módulos heredados leen sus opciones desde el entorno.
load_dotenv()

from backend.core import vectorstore
from backend.errores import ApiError
from backend.routers import chat, collections, debug, herramientas, ingest
from backend.schemas import ErrorOut
from backend.settings import get_settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    print(f"[startup] VSTORE_BACKEND={vectorstore.BACKEND}")
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(ApiError)
    async def handle_api_error(request: Request, error: ApiError) -> JSONResponse:
        body = ErrorOut(code=error.code, message=error.message)
        return JSONResponse(status_code=error.status, content=body.model_dump())

    for router in (collections, ingest, chat, debug, herramientas):
        app.include_router(router.router)

    return app


app = create_app()
