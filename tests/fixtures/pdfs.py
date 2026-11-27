from io import BytesIO
from random import Random

import pytest
from PIL import Image
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


@pytest.fixture
def pdf_texto():
    output = BytesIO()
    pdf = canvas.Canvas(output, invariant=True)
    for page in (1, 2):
        pdf.drawString(72, 720, f"Texto de la pagina {page}.")
        pdf.showPage()
    pdf.save()
    return output.getvalue()


@pytest.fixture
def pdf_sin_texto():
    output = BytesIO()
    pdf = canvas.Canvas(output, invariant=True)
    pdf.rect(72, 720, 100, 30)
    pdf.save()
    return output.getvalue()


@pytest.fixture
def pdf_10mb():
    output = BytesIO()
    size = (2048, 2048)
    noise = Random(0).randbytes(size[0] * size[1] * 3)
    image = Image.frombytes("RGB", size, noise)
    pdf = canvas.Canvas(output, invariant=True)
    pdf.drawString(72, 720, "Documento con una imagen grande.")
    pdf.drawImage(ImageReader(image), 72, 300, width=400, height=400)
    pdf.save()
    return output.getvalue()
