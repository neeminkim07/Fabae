import sys, re, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
sys.path.insert(0, str(Path(__file__).parent))
from pypdf import PdfReader
base = Path.home() / "Downloads"
for n in (4, 5):
    reader = PdfReader(base / f"Web_Security_Basics_Session_{n}.pptx.pdf")
    print(f"\n====== SESSION {n} ({len(reader.pages)} pages) ======")
    for i, page in enumerate(reader.pages, 1):
        print(f"\n--- {i} ---\n{page.extract_text()}")
with zipfile.ZipFile(base / "Web_Security_Basics_Session_6.pptx") as z:
    slides = sorted((s for s in z.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", s)), key=lambda s:int(re.search(r"slide(\d+)",s).group(1)))
    print(f"\n====== SESSION 6 ({len(slides)} slides) ======")
    ns = {"a":"http://schemas.openxmlformats.org/drawingml/2006/main"}
    for slide in slides:
        root=ET.fromstring(z.read(slide))
        print(f"\n--- {slide} ---\n" + "\n".join(t.text or "" for t in root.findall(".//a:t",ns)))
