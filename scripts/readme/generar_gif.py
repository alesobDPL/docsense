"""Convierte la grabación de Playwright en el GIF del README."""

import argparse
import json
from pathlib import Path
import shutil
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parents[2]
RECORDING = ROOT / "frontend/test-results/readme"
MAX_BYTES = 4 * 1024 * 1024


def construir_ordenes(ffmpeg, video, paleta, salida, inicio_s, fin_s, fps, colores, ancho) -> list[list[str]]:
    clip = [str(ffmpeg), "-ss", str(inicio_s), "-to", str(fin_s), "-i", str(video)]
    scale = f"fps={fps},scale={ancho}:-1:flags=lanczos"
    return [
        [*clip, "-vf", f"{scale},palettegen=max_colors={colores}:stats_mode=diff",
         "-frames:v", "1", "-y", str(paleta)],
        [*clip, "-i", str(paleta), "-lavfi",
         f"[0:v]{scale}[clip];[clip][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle",
         "-loop", "0", "-y", str(salida)],
    ]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fps", type=int, default=10)
    parser.add_argument("--colores", type=int, default=128)
    parser.add_argument("--ancho", type=int, default=960)
    parser.add_argument("--video", type=Path, default=RECORDING / "flujo-cita.webm")
    parser.add_argument("--marcas", type=Path, default=RECORDING / "flujo-cita.json")
    parser.add_argument("--salida", type=Path, default=ROOT / "docs/img/flujo-cita.gif")
    args = parser.parse_args(argv)

    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        parser.error("Instala ffmpeg y añádelo al PATH.")
    if args.fps <= 0 or args.ancho <= 0 or not 4 <= args.colores <= 256:
        parser.error("Usa valores positivos para --fps y --ancho, y entre 4 y 256 para --colores.")

    for label, path in (("vídeo", args.video), ("JSON de marcas", args.marcas)):
        if not path.is_file():
            parser.error(f"Falta el {label}: {path}")
    try:
        marks = json.loads(args.marcas.read_text(encoding="utf-8"))
        start, end = marks["inicio_s"], marks["fin_s"]
    except (OSError, ValueError, TypeError, KeyError) as error:
        parser.error(f"No se pudieron leer las marcas: {error}")
    if not all(type(mark) in (int, float) for mark in (start, end)):
        parser.error("inicio_s y fin_s deben ser números.")
    if not 0 <= start < end < float("inf"):
        parser.error("Las marcas deben cumplir 0 <= inicio_s < fin_s y ser finitas.")

    try:
        args.salida.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=args.salida.parent) as directory:
            palette = Path(directory) / "paleta.png"
            gif = Path(directory) / "flujo-cita.gif"
            for command in construir_ordenes(
                ffmpeg, args.video, palette, gif, start, end, args.fps, args.colores, args.ancho
            ):
                subprocess.run(command, check=True)
            size = gif.stat().st_size
            if size > MAX_BYTES:
                parser.error("El GIF supera 4 MB. Prueba --fps 8, luego --colores 96 y luego --ancho 800.")
            gif.replace(args.salida)
    except (OSError, subprocess.CalledProcessError) as error:
        parser.error(f"No se pudo generar el GIF: {error}")
    print(f"{args.salida} ({size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
