import logging

from fastapi import APIRouter
from fastapi.responses import FileResponse
from fastapi.routing import APIRoute

from backend import demo
from backend.core.vectorstore import clear_collection, collection_docs, list_collections
from backend.errores import ApiError, DemoReadOnlyError, FileNotFoundApiError, InvalidDocIdError
from backend.routers.debug import APP_VERSION
from backend.schemas import CollectionOut, ConfigOut, DocOut
from backend.settings import get_settings
from backend.storage import delete_collection_files, has_file, pdf_path, validate_doc_id


logger = logging.getLogger(__name__)


class _CollectionRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def handle(request):
            try:
                return await handler(request)
            except ApiError:
                raise
            except Exception as error:
                logger.exception("Falló una operación de colecciones.")
                raise ApiError(500, "collection_failed", "No se pudo completar la operación.") from error

        return handle


router = APIRouter(route_class=_CollectionRoute)


@router.get("/config")
def config() -> ConfigOut:
    settings = get_settings()
    return ConfigOut(
        demo=settings.demo_mode,
        model=settings.llm_model,
        max_files=settings.max_files,
        version=APP_VERSION,
    )


@router.get("/collections")
def collections() -> list[CollectionOut]:
    if get_settings().demo_mode:
        return demo.demo_collections()
    result = []
    for name in list_collections():
        docs = collection_docs(name)
        result.append(CollectionOut(name=name, docs=len(docs), chunks=sum(doc["chunks"] for doc in docs)))
    return result


@router.get("/collections/{collection}/docs")
def list_docs(collection: str) -> list[DocOut]:
    if get_settings().demo_mode:
        return demo.demo_docs(collection)
    result = []
    for doc in collection_docs(collection):
        try:
            doc_id = validate_doc_id(doc["doc_id"])
        except InvalidDocIdError:
            saved = False
        else:
            saved = has_file(collection, doc_id)
        result.append(DocOut(**doc, has_file=saved))
    return result


@router.get("/collections/{collection}/docs/{doc_id:path}/file", response_class=FileResponse)
def get_pdf(collection: str, doc_id: str) -> FileResponse:
    path = demo.demo_pdf_path(collection, doc_id) if get_settings().demo_mode else pdf_path(collection, doc_id)
    if not path.is_file():
        raise FileNotFoundApiError()
    return FileResponse(path, media_type="application/pdf")


@router.delete("/collections/{collection}")
def clear(collection: str):
    if get_settings().demo_mode:
        raise DemoReadOnlyError()
    clear_collection(collection)
    delete_collection_files(collection)
    return {"ok": True, "cleared": collection}
