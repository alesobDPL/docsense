import hashlib

import pytest

from backend.errores import InvalidDocIdError
from backend.settings import get_settings
from backend.storage import pdf_path, validate_doc_id


@pytest.mark.parametrize(
    "bad",
    [
        "../../etc/passwd", "..%2f..%2f", "ABCDEF0123456789", "abc",
        "0123456789abcdef0", "", "0123456789abcdef\n",
    ],
)
def test_validate_doc_id_rechaza(bad):
    with pytest.raises(InvalidDocIdError):
        validate_doc_id(bad)


def test_pdf_path_queda_dentro_de_data_dir(tmp_path, monkeypatch):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    get_settings.cache_clear()

    path = pdf_path("../../fuera", "0123456789abcdef")

    assert path.resolve().is_relative_to((tmp_path / "files").resolve())
    assert path.parent.name == hashlib.sha1(b"../../fuera").hexdigest()[:16]
    assert path.name == "0123456789abcdef.pdf"
