import os
import subprocess
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
THIS_TEST = Path(__file__).resolve().relative_to(ROOT)
TEXT_SUFFIXES = {".py", ".txt", ".yml", ".yaml", ".toml", ".md", ".example"}


def files_containing(term: str) -> list[Path]:
    result = subprocess.run(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
        cwd=ROOT,
        check=True,
        stdout=subprocess.PIPE,
    )
    matches = []
    for name in result.stdout.split(b"\0"):
        if not name:
            continue
        relative = Path(os.fsdecode(name))
        if relative == THIS_TEST or relative.parts[0] == "docs":
            continue
        if relative.suffix.lower() not in TEXT_SUFFIXES and relative.name != "Dockerfile":
            continue
        path = ROOT / relative
        if path.is_file() and term in path.read_text(encoding="utf-8", errors="ignore").lower():
            matches.append(relative)
    return matches


def test_sin_streamlit():
    assert files_containing("streamlit") == []


def test_sin_force_citations():
    assert files_containing("force_citations") == []
