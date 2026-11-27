from pathlib import Path

from backend.schemas import Highlight


def select_quote(chunk_text: str, answer_sentence: str) -> str:
    return chunk_text[:200]


def locate_quote(pdf: Path, page: int, quote: str) -> Highlight | None:
    return None
