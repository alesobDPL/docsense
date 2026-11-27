"""Genera los PDF de la colección a partir de sus fuentes en Markdown."""

import hashlib
import re
from io import BytesIO
from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen.canvas import Canvas


ROOT = Path(__file__).resolve().parents[2]
DEMO = ROOT / "demo"
MARGIN = 64


def construir_pdf(md: Path) -> bytes:
    header, *sections = md.read_text(encoding="utf-8").strip().split("\n## ")
    title, footer = header.strip().split("\n\n")
    title = title.removeprefix("# ")
    footer = footer.removeprefix("> ")
    stream = BytesIO()
    pdf = Canvas(stream, pagesize=A4, invariant=True)
    pdf.setTitle(title)
    pdf.setAuthor("Ventisca Logística")
    pdf.setCreator("Ventisca Logística")
    pdf.setProducer("Ventisca Logística")
    width, height = A4
    for number, section in enumerate(sections, start=1):
        heading, *paragraphs = section.strip().split("\n\n")
        pdf.setFont("Helvetica", 11)
        pdf.drawString(MARGIN, height - 66, title)
        pdf.drawRightString(width - MARGIN, height - 66, f"{number} / {len(sections)}")
        pdf.line(MARGIN, height - 78, width - MARGIN, height - 78)
        pdf.setFont("Helvetica-Bold", 21)
        pdf.drawString(MARGIN, height - 133, heading)
        body = pdf.beginText(MARGIN, height - 181)
        body.setFont("Helvetica", 12, leading=19)
        for paragraph in paragraphs:
            for line in simpleSplit(" ".join(paragraph.split()), "Helvetica", 12, width - 2 * MARGIN):
                body.textLine(line)
            body.textLine()
        pdf.drawText(body)
        pdf.setFont("Helvetica", 10)
        pdf.drawString(MARGIN, 45, footer)
        pdf.showPage()
    pdf.save()
    # Quita la firma comercial de los comentarios de cabecera y tráiler.
    # Los espacios conservan los offsets de la tabla de referencias del PDF.
    return re.sub(
        rb"(?m)^(%[^\r\n]*?) ReportLab [Gg]enerated PDF document[^\r\n]*",
        lambda match: match[1].ljust(len(match[0])),
        stream.getvalue(),
    )


def main():
    files = DEMO / "files"
    files.mkdir(parents=True, exist_ok=True)
    generated = set()
    for source in sorted((DEMO / "fuentes").glob("*.md")):
        data = construir_pdf(source)
        doc_id = hashlib.sha1(data).hexdigest()[:16]
        path = files / f"{doc_id}.pdf"
        path.write_bytes(data)
        generated.add(path)
    for obsolete in set(files.glob("*.pdf")) - generated:
        obsolete.unlink()


if __name__ == "__main__":
    main()
