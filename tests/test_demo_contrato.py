import hashlib
import re
from pathlib import Path

import pdfplumber
import pytest

from backend.schemas import DemoChatFile, DemoCollectionFile


DEMO = Path(__file__).resolve().parents[1] / "demo"
FOOTER = "Documento ficticio para demostración"
TITLES = {"informe-anual-2025", "politica-de-datos", "manual-de-operacion"}


@pytest.fixture(scope="module")
def collection():
    return DemoCollectionFile.model_validate_json((DEMO / "collection.json").read_bytes())


def test_demo_sources():
    sources = list((DEMO / "fuentes").glob("*.md"))
    assert {source.stem for source in sources} == TITLES
    for source in sources:
        text = source.read_text(encoding="utf-8")
        assert "Ventisca Logística" in text and FOOTER in text


def test_collection_and_pdfs(collection):
    assert collection.collection == "Ventisca Logística"
    assert len(collection.docs) == 3
    assert {doc.doc_title for doc in collection.docs} == TITLES
    assert {p.name for p in (DEMO / "files").glob("*.pdf")} == {
        f"{doc.doc_id}.pdf" for doc in collection.docs
    }
    for doc in collection.docs:
        path = DEMO / "files" / f"{doc.doc_id}.pdf"
        data = path.read_bytes()
        assert doc.has_file and hashlib.sha1(data).hexdigest()[:16] == doc.doc_id
        assert b"ReportLab" not in data
        with pdfplumber.open(path) as pdf:
            assert 3 <= len(pdf.pages) == doc.pages <= 6
            pages = [page.extract_text() for page in pdf.pages]
            assert all(page.endswith(FOOTER) for page in pages)
            assert any("Ventisca" in page for page in pages)
            if doc.doc_title == "manual-de-operacion":
                assert any(
                    re.search(r"Si se corta la cadena de frío[^.\n]+\n[^.\n]+\.", page)
                    for page in pages
                )


@pytest.mark.parametrize("sid", ["s1", "s2", "s3", "s4"])
def test_chat_references(sid, collection):
    chat = DemoChatFile.model_validate_json((DEMO / "chat" / f"{sid}.json").read_bytes())
    assert chat.suggestion_id == sid and not chat.response.abstained
    citations = chat.response.citations
    assert any(citation.highlight is not None for citation in citations)
    chunks = {chunk.id: chunk for chunk in collection.chunks}
    doc_ids = {doc.doc_id for doc in collection.docs}
    for citation in citations:
        assert citation.doc_id in doc_ids
        meta = chunks[citation.chunk_id].meta
        assert (meta["doc_id"], meta["page"]) == (citation.doc_id, citation.page)
        highlight = citation.highlight
        if highlight is not None:
            assert highlight.rects
            for rect in highlight.rects:
                assert 0 <= rect.x0 < rect.x1 <= highlight.page_width
                assert 0 <= rect.top < rect.bottom <= highlight.page_height
