import re
from difflib import SequenceMatcher
from operator import itemgetter
from pathlib import Path
from unicodedata import combining, normalize as unicode_normalize

import pdfplumber

from backend.schemas import Highlight, Rect


_SENTENCE_BREAK = re.compile(r"(?<=[.!?])\s+")
_LINE_END_HYPHEN = re.compile(
    r"(?<=[^\W\d_])[-\u00ad][^\S\r\n]*\r?\n[^\S\r\n]*(?=[^\W\d_])"
)
_WORD = re.compile(r"[^\W_]+")
_STOPWORDS = frozenset("""
    a al algo ante antes como con contra cual cuando de del desde donde durante e el ella
    ellos en entre era es esa ese eso esta este esto fue ha hasta hay la las le les lo los
    mas me mi muy ni no nos o otra otro para pero por porque que quien se ser si sin sobre
    son su sus te tu un una uno unas unos y ya

    a about an and are as at be been being but by can could did do does for from had has
    have he her here him his how i if in into is it its may me my no nor not of on or our
    she should so than that the their them then there these they this those to too up us
    was we were what when where which who will with would you your
""".split())
_MIN_WORD_LENGTH = 3
_MIN_QUOTE_WORDS = 12
_MAX_QUOTE_CHARS = 400
_MIN_SIMILARITY = 0.8
_LINE_TOLERANCE = 3


def split_sentences(text: str) -> list[str]:
    text = text.strip()
    return _SENTENCE_BREAK.split(text) if text else []


def normalize(text: str, drop_stopwords: bool) -> list[str]:
    decomposed = unicode_normalize("NFKD", text).lower()
    unaccented = "".join(char for char in decomposed if not combining(char))
    tokens = _WORD.findall(_LINE_END_HYPHEN.sub("", unaccented))
    if drop_stopwords:
        return [
            word for word in tokens
            if len(word) >= _MIN_WORD_LENGTH and word not in _STOPWORDS
        ]
    return tokens


def select_quote(chunk_text: str, answer_sentence: str) -> str:
    sentences = split_sentences(chunk_text)
    if not sentences:
        return ""

    answer_words = set(normalize(answer_sentence, drop_stopwords=True))
    best_index = 0
    best_score = 0.0
    for index, sentence in enumerate(sentences):
        words = set(normalize(sentence, drop_stopwords=True))
        shared = words & answer_words
        if shared:
            score = len(shared) / len(words | answer_words)
            if score > best_score:
                best_index, best_score = index, score

    quote = sentences[best_index]
    if (
        best_score > 0
        and len(quote.split()) < _MIN_QUOTE_WORDS
        and best_index + 1 < len(sentences)
    ):
        quote = f"{quote} {sentences[best_index + 1]}"
    if len(quote) > _MAX_QUOTE_CHARS:
        cut = quote.rfind(" ", 0, _MAX_QUOTE_CHARS + 1)
        quote = quote[:cut if cut >= 0 else _MAX_QUOTE_CHARS].rstrip()
    return quote


def _page_tokens(words: list[dict]) -> tuple[list[str], list[tuple[int, int]]]:
    tokens = []
    word_spans = []
    start = 0
    for index, word in enumerate(words):
        end = index + 1
        if end < len(words):
            following = words[end]
            if abs(following["top"] - word["top"]) >= _LINE_TOLERANCE:
                if _LINE_END_HYPHEN.search(f"{word['text']}\n{following['text']}"):
                    continue

        # Un token puede abarcar dos palabras físicas si hay un guion de fin de línea.
        text = "\n".join(part["text"] for part in words[start:end])
        normalized = normalize(text, drop_stopwords=False)
        tokens.extend(normalized)
        word_spans.extend([(start, end)] * len(normalized))
        start = end
    return tokens, word_spans


def _line_rects(words: list[dict], width: float, height: float) -> list[Rect]:
    lines: list[list[dict]] = []
    for word in sorted(words, key=itemgetter("top")):
        if not lines or word["top"] - lines[-1][0]["top"] >= _LINE_TOLERANCE:
            lines.append([])
        lines[-1].append(word)

    rects = []
    for line in lines:
        x0 = max(0, min(word["x0"] for word in line))
        top = max(0, line[0]["top"])
        x1 = min(width, max(word["x1"] for word in line))
        bottom = min(height, max(word["bottom"] for word in line))
        if x0 < x1 and top < bottom:
            rects.append(Rect(x0=x0, top=top, x1=x1, bottom=bottom))
    return rects


def locate_quote(pdf: Path, page: int, quote: str) -> Highlight | None:
    quote_tokens = normalize(quote, drop_stopwords=False)
    if page < 1 or not quote_tokens:
        return None

    try:
        with pdf.open("rb") as stream, pdfplumber.open(stream) as document:
            if page > len(document.pages):
                return None
            pdf_page = document.pages[page - 1]
            words = pdf_page.extract_words()
            width, height = pdf_page.width, pdf_page.height
    except Exception:
        # Los PDFs ilegibles pueden fallar tanto al abrirlos como al extraer texto.
        return None

    tokens, word_spans = _page_tokens(words)
    size = len(quote_tokens)
    starts = range(len(tokens) - size + 1)
    start = next(
        (index for index in starts if tokens[index : index + size] == quote_tokens),
        None,
    )
    if start is None:
        start, score = max(
            (
                (index, SequenceMatcher(None, quote_tokens, tokens[index : index + size]).ratio())
                for index in starts
            ),
            key=itemgetter(1),
            default=(0, 0.0),
        )
        if score < _MIN_SIMILARITY:
            return None

    first_word = word_spans[start][0]
    after_last_word = word_spans[start + size - 1][1]
    rects = _line_rects(words[first_word:after_last_word], width, height)
    if not rects:
        return None
    return Highlight(page_width=width, page_height=height, rects=rects)
