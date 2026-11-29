"""Bounded first-page OCR; values remain proposals until confirmed."""
from io import BytesIO
import re
import shutil
import subprocess
import threading

from fastapi import HTTPException
from PIL import Image
import pypdfium2 as pdfium

from .intelligence import clean_photo

pdf_lock = threading.Lock()
LABELS = {"pH": "pH", "electrical conductivity": "EC", "EC": "EC",
          "organic carbon": "OC", "nitrogen": "N", "phosphorus": "P", "potassium": "K",
          "zinc":"Zn", "boron":"B", "iron":"Fe"}


def proposals(text):
    values = []
    for name, key in LABELS.items():
        pattern = rf"^\s*{re.escape(name)}\s*[:=\-]?\s*(\d+(?:[.,]\d+)?)\s*([^\s,;]{{0,16}})\s*$"
        match = re.search(pattern, text, flags=re.MULTILINE | re.IGNORECASE)
        if match and not any(x["parameter"] == key for x in values):
            values.append({"parameter":key,"value":float(match[1].replace(",",".")),"unit":match[2]})
    return values


def extract(data, locale):
    if len(data)>5*1024**2:
        raise HTTPException(413,"Report exceeds 5 MB")
    if data.startswith(b"%PDF-"):
        try:
            with pdf_lock, pdfium.PdfDocument(data) as document:
                page = document[0]
                width,height=page.get_size()
                if min(width,height)<=0:
                    raise ValueError()
                image=page.render(scale=min(2,1800/max(width,height))).to_pil()
                out=BytesIO()
                image.save(out,"PNG")
                raster=out.getvalue()
        except (RuntimeError, ValueError, IndexError, pdfium.PdfiumError):
            raise HTTPException(422,"Cannot read the PDF")
        mime="application/pdf"
    else:
        raster=clean_photo(data)
        mime=Image.open(BytesIO(data)).get_format_mimetype()
    exe=shutil.which("tesseract")
    if not exe:
        return mime, [], "ocr_unavailable"
    lang={"en":"eng","hi":"hin","mr":"mar","gu":"guj","pa":"pan","bn":"ben","kn":"kan","ta":"tam","te":"tel"}[locale]
    try:
        languages=subprocess.run([exe,"--list-langs"],capture_output=True,text=True,timeout=4).stdout.splitlines()
        if lang not in languages:
            return mime, [], "language_unavailable"
        res=subprocess.run([exe,"stdin","stdout","-l",lang,"--psm","6"],input=raster,capture_output=True,timeout=15)
    except (OSError,subprocess.TimeoutExpired):
        return mime, [], "ocr_unavailable"
    return mime, proposals(res.stdout.decode(errors="replace")), "review" if res.returncode==0 else "ocr_unavailable"
