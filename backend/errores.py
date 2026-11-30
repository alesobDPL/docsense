class ApiError(Exception):
    status: int
    code: str
    message: str

    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


class MissingApiKeyError(ApiError):
    def __init__(self):
        super().__init__(503, "missing_api_key", "Configura OPENAI_API_KEY en el archivo .env.")


class DemoReadOnlyError(ApiError):
    def __init__(self):
        super().__init__(403, "demo_read_only", "El modo demo es de solo lectura.")


class InvalidDocIdError(ApiError):
    def __init__(self):
        super().__init__(400, "invalid_doc_id", "El identificador del documento no es válido.")


class InvalidCollectionError(ApiError):
    def __init__(self, message: str = "El nombre de la colección no es válido."):
        super().__init__(400, "invalid_collection", message)


class InvalidRequestError(ApiError):
    def __init__(self, message: str = "La solicitud no es válida."):
        super().__init__(400, "invalid_request", message)


class FileNotFoundApiError(ApiError):
    def __init__(self):
        super().__init__(404, "file_not_found", "El documento no tiene un PDF guardado.")


class LlmDisabledError(Exception):
    """El modo demo no permite llamadas al modelo."""
