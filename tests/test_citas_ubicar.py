import pytest

from backend.core.citas import locate_quote
from tests.fixtures.pdf_citas import pdf_citas


EXACT_QUOTE = "Todos los respaldos se cifran antes de salir del servidor de origen."


def test_locate_exact(pdf_citas):
    highlight = locate_quote(pdf_citas, 1, EXACT_QUOTE)

    assert highlight is not None
    assert highlight.page_width == pytest.approx(595.28, abs=1)
    assert highlight.page_height == pytest.approx(841.89, abs=1)
    assert len(highlight.rects) == 1
    rect = highlight.rects[0]
    assert 0 <= rect.x0 < rect.x1 <= highlight.page_width
    assert 0 <= rect.top < rect.bottom <= highlight.page_height


def test_locate_word_split_across_lines(pdf_citas):
    quote = "Los registros de temperatura se conservan durante cinco años."
    highlight = locate_quote(pdf_citas, 2, quote)

    assert highlight is not None
    assert len(highlight.rects) == 2
    first, second = highlight.rects
    assert first.top < second.top
    for rect in highlight.rects:
        assert 0 <= rect.x0 < rect.x1 <= highlight.page_width
        assert 0 <= rect.top < rect.bottom <= highlight.page_height
        assert rect.x0 == pytest.approx(72)


def test_locate_approximate(pdf_citas):
    quote = "Todos los respaldos se cifran antes de salir del servidor origen"
    assert locate_quote(pdf_citas, 1, quote) is not None


@pytest.mark.parametrize(
    ("quote", "found"),
    [
        ("Todos los respaldos se cifran antes de salir seguro externo", True),
        ("Todos los respaldos se cifran antes de rápido seguro externo", False),
    ],
)
def test_locate_similarity_threshold(pdf_citas, quote, found):
    assert (locate_quote(pdf_citas, 1, quote) is not None) == found


def test_locate_absent_quote(pdf_citas):
    quote = "Texto que no está en ninguna página del documento de prueba"
    assert locate_quote(pdf_citas, 1, quote) is None


def test_locate_missing_file(tmp_path):
    assert locate_quote(tmp_path / "ausente.pdf", 1, EXACT_QUOTE) is None


def test_locate_unreadable_pdf(tmp_path):
    pdf = tmp_path / "ilegible.pdf"
    pdf.write_bytes(b"%PDF-1.7\n")
    assert locate_quote(pdf, 1, EXACT_QUOTE) is None


@pytest.mark.parametrize("page", [0, 3])
def test_locate_out_of_range_page(pdf_citas, page):
    assert locate_quote(pdf_citas, page, EXACT_QUOTE) is None
