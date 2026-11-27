from pathlib import Path

import pytest
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas


@pytest.fixture
def pdf_citas(tmp_path: Path) -> Path:
    pdf = tmp_path / "citas.pdf"
    document = canvas.Canvas(str(pdf), pagesize=A4)

    document.drawString(
        72, 770, "Todos los respaldos se cifran antes de salir del servidor de origen."
    )
    document.drawString(72, 752, "The original server keeps an audit log.")
    document.showPage()

    document.drawString(72, 770, "Los regis-")
    document.drawString(72, 752, "tros de temperatura se conservan durante cinco años.")
    document.save()

    return pdf
