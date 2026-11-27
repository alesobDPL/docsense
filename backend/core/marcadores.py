import re


_MARKER = re.compile(r"(?<![ \t])([ \t]*)\[([0-9]+)\]")


def process_markers(answer: str, n_evidence: int) -> tuple[str, list[int]]:
    """Renumerar las referencias válidas en su orden de aparición."""
    numbers: dict[int, int] = {}
    max_digits = len(str(n_evidence))
    removed = False

    def replace(match: re.Match[str]) -> str:
        nonlocal removed
        spacing, digits = match.groups()
        digits = digits.lstrip("0")
        index = int(digits) if 0 < len(digits) <= max_digits else 0
        if not 1 <= index <= n_evidence:
            removed = True
            return ""
        number = numbers.setdefault(index, len(numbers) + 1)
        return f"{spacing}[{number}]"

    rewritten = _MARKER.sub(replace, answer)
    return rewritten.strip() if removed else rewritten, list(numbers)


def sentence_with_marker(answer: str, n: int) -> str:
    """Devolver la primera frase con el marcador indicado."""
    marker = f"[{n}]"
    sentences = re.split(r"(?<=[.!?])\s+|\n+", answer)
    return next((sentence.strip() for sentence in sentences if marker in sentence), "")
