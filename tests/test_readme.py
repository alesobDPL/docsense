import importlib.util
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

import pytest

from backend.settings import Settings


ROOT = Path(__file__).resolve().parents[1]
GIF = "docs/img/flujo-cita.gif"
REQUIRED_VARIABLES = {
    "OPENAI_API_KEY", "DEMO_MODE", "LLM_MODEL", "EMBEDDING_MODEL",
    "VSTORE_BACKEND", "CORS_ORIGINS",
}


class ImageSources(HTMLParser):
    def __init__(self):
        super().__init__()
        self.sources = []

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if not value:
                continue
            if name == "src":
                self.sources.append(value)
            elif name == "srcset":
                candidates = re.findall(r"(\S+?)(?:\s+\d+(?:\.\d+)?[wx])?(?:,\s*|$)", value)
                self.sources.extend(candidates)


def readme():
    return (ROOT / "README.md").read_text(encoding="utf-8")


def readme_targets():
    # Los destinos se comprueban en el Markdown, sin interpretar bloques de código.
    markdown = re.sub(r"(?ms)^```[^\n]*\n.*?^```[^\n]*$", "", readme())
    # La búsqueda no consume el enlace exterior para incluir también su imagen.
    links = r"(?<!!) (?=(!?)\[(?:[^\[\]\n]|\[[^\]\n]*\])*\]\(\s*(<[^>]+>|[^\s)]+))"
    for image, raw in re.findall(links, markdown, re.VERBOSE):
        yield bool(image), raw.strip("<>")
    html = ImageSources()
    html.feed(markdown)
    yield from ((True, raw) for raw in html.sources)


def relative_path(raw):
    url = urlsplit(raw)
    if not url.scheme and not url.netloc and url.path:
        return Path(unquote(url.path))
    return None


def test_enlaces_relativos():
    paths = {relative_path(raw) for _, raw in readme_targets()} - {None}
    assert Path("LICENSE") in paths
    # La tabla de arquitectura incluye enlaces a directorios.
    missing = sorted(path.as_posix() for path in paths if not (ROOT / path).exists())
    assert not missing, f"Destinos inexistentes: {missing}"


def test_rutas_de_imagenes():
    images = {relative_path(raw) for image, raw in readme_targets() if image}
    assert Path(GIF) in images
    for path in images - {None}:
        assert (ROOT / path).resolve().is_relative_to(ROOT / "docs" / "img")


def test_peso_de_imagenes():
    failures = []
    for raw in sorted({raw for image, raw in readme_targets() if image}):
        path = relative_path(raw)
        if path is None:
            continue
        file = ROOT / path
        if not file.is_file():
            failures.append(f"{path}: falta el archivo")
            continue
        size = file.stat().st_size
        if path.suffix.lower() == ".png" and size >= 1024 * 1024:
            failures.append(f"{path}: debe pesar menos de 1 MiB")
        if path.suffix.lower() == ".gif" and size > 4 * 1024 * 1024:
            failures.append(f"{path}: supera 4 MiB")
    assert not failures, failures


def test_readme_sin_claves():
    assert not re.search(r"sk-[A-Za-z0-9_-]{16,}", readme())


def test_variables_de_configuracion():
    section = re.search(r"(?ms)^## Configuración\s*\n(.*?)(?=^## |\Z)", readme())
    assert section, "Falta la sección Configuración"
    rows = "\n".join(line for line in section[1].splitlines() if line.startswith("|"))
    variables = set(re.findall(r"\|\s*`([A-Z][A-Z0-9_]*)`\s*(?=\|)", rows))
    example = (ROOT / ".env.example").read_text(encoding="utf-8")
    declared = set(re.findall(r"(?m)^\s*#?\s*([A-Z][A-Z0-9_]*)=", example))
    allowed = declared | {field.upper() for field in Settings.model_fields}
    assert REQUIRED_VARIABLES <= variables <= allowed


def test_licencia_mit():
    license_lines = (ROOT / "LICENSE").read_text(encoding="utf-8").splitlines()
    assert license_lines[0] == "MIT License"
    assert "Copyright (c) 2026 alesobDPL" in license_lines


@pytest.mark.parametrize("filename", ["README.md", "LICENSE"])
def test_sin_terminos_prohibidos(filename):
    content = (ROOT / filename).read_text(encoding="utf-8").casefold()
    for term in ("docs/privado", "superpowers", "agents.md", "claude.md", "codex", "stream" + "lit"):
        assert term not in content


@pytest.fixture
def gif_script():
    spec = importlib.util.spec_from_file_location(
        "generar_gif", ROOT / "scripts/readme/generar_gif.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_ordenes_ffmpeg(gif_script):
    generate, apply = gif_script.construir_ordenes(
        "ffmpeg", Path("clip demo.webm"), Path("paleta.png"), Path("salida.gif"),
        1.25, 9.5, 8, 96, 800,
    )
    for command in (generate, apply):
        assert command[0] == "ffmpeg"
        assert command[command.index("-ss") + 1] == "1.25"
        assert command[command.index("-to") + 1] == "9.5"
        assert command[command.index("-i") + 1] == "clip demo.webm"
    scale = "fps=8,scale=800:-1:flags=lanczos"
    assert generate[generate.index("-vf") + 1] == f"{scale},palettegen=max_colors=96:stats_mode=diff"
    assert generate[-1] == "paleta.png"
    assert "paleta.png" in apply
    assert f"{scale}[clip]" in apply[apply.index("-lavfi") + 1]
    assert "paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" in apply[apply.index("-lavfi") + 1]
    assert apply[apply.index("-loop") + 1] == "0"
    assert "-y" in apply
    assert apply[-1] == "salida.gif"


def test_ffmpeg_ausente(gif_script, monkeypatch, capsys):
    monkeypatch.setattr(gif_script.shutil, "which", lambda name: None)
    with pytest.raises(SystemExit) as error:
        gif_script.main([])
    assert error.value.code != 0
    message = capsys.readouterr().err
    assert "ffmpeg" in message and "PATH" in message


@pytest.fixture
def gif_setup(gif_script, monkeypatch, tmp_path):
    temporary = tmp_path / "temporal"
    temporary.mkdir()
    monkeypatch.setattr(gif_script.tempfile, "tempdir", str(temporary))
    monkeypatch.setattr(gif_script.shutil, "which", lambda name: "ffmpeg")

    inputs = tmp_path / "entrada"
    inputs.mkdir()
    video = inputs / "video.webm"
    video.write_bytes(b"video")
    marks = inputs / "marcas.json"
    marks.write_text('{"inicio_s": 0, "fin_s": 1}', encoding="utf-8")

    output = tmp_path / "img" / "flujo-cita.gif"
    output.parent.mkdir()
    arguments = ["--video", str(video), "--marcas", str(marks), "--salida", str(output)]

    def stub_ffmpeg(gif_bytes):
        parents = []

        def run(command, *, check):
            assert check is True
            destination = Path(command[-1])
            destination.write_bytes(gif_bytes if destination.suffix == ".gif" else b"paleta")
            parents.append(destination.parent)
            return gif_script.subprocess.CompletedProcess(command, 0)

        monkeypatch.setattr(gif_script.subprocess, "run", run)
        return parents

    return arguments, output, temporary, stub_ffmpeg


def test_gif_en_temporal_del_sistema(gif_script, gif_setup):
    arguments, output, temporary, stub_ffmpeg = gif_setup
    output.write_bytes(b"anterior")
    parents = stub_ffmpeg(b"nuevo")

    gif_script.main(arguments)

    assert list(output.parent.iterdir()) == [output]
    assert output.read_bytes() == b"nuevo"
    assert len(parents) == 2
    for parent in parents:
        assert parent.is_relative_to(temporary)
        assert not parent.is_relative_to(output.parent)
    assert list(temporary.iterdir()) == []


def test_gif_demasiado_grande(gif_script, gif_setup, capsys):
    arguments, output, temporary, stub_ffmpeg = gif_setup
    parents = stub_ffmpeg(b"g" * (gif_script.MAX_BYTES + 1))

    with pytest.raises(SystemExit) as error:
        gif_script.main(arguments)

    assert error.value.code != 0
    assert "--fps 8" in capsys.readouterr().err
    assert list(output.parent.iterdir()) == []
    assert list(temporary.iterdir()) == []
    assert len(parents) == 2
    assert all(parent.is_relative_to(temporary) for parent in parents)
