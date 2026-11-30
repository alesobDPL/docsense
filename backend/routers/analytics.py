import logging

from fastapi import APIRouter
from fastapi.routing import APIRoute

from backend import demo
from backend.core.analisis_cache import obtener_analisis
from backend.errores import ApiError, LlmDisabledError
from backend.schemas import AnalyticsOut
from backend.settings import get_settings
from backend.storage import validate_collection


logger = logging.getLogger(__name__)


class _AnalyticsRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def handle(request):
            try:
                return await handler(request)
            except (ApiError, LlmDisabledError):
                raise
            except Exception as error:
                logger.exception("Falló el análisis de la colección.")
                raise ApiError(500, "analytics_failed", "No se pudo analizar la colección.") from error

        return handle


router = APIRouter(route_class=_AnalyticsRoute)


@router.get("/collections/{collection:path}/analytics", response_model=AnalyticsOut)
def analytics(collection: str, refresh: bool = False) -> AnalyticsOut:
    collection = validate_collection(collection)
    if get_settings().demo_mode:
        return demo.demo_analytics(collection)
    return obtener_analisis(collection, refresh)
