# backend/core/vectorstore.py
from backend.settings import get_settings

BACKEND = get_settings().vstore_backend.lower()

if BACKEND == "chroma":
    from .vstore_chroma import (
        upsert_chunks, query, load_collection, clear_collection
    )
else:
    # tu mini-store actual
    from .vstore_mini import (
        upsert_chunks, query, load_collection, clear_collection
    )


# elif BACKEND == "qdrant":
#    # si más adelante agregas Qdrant:
#    from .vstore_qdrant import (
#        upsert_chunks, query, load_collection, clear_collection
#    ) 
#
