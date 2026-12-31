import sys
from pathlib import Path
from pypdf import PdfReader

directory = Path(__file__).parent
for index, path in enumerate(sorted((Path.home() / "Downloads").glob("[[]studocu.com] - *.pdf")), 1):
    reader = PdfReader(path)
    pages = [page.extract_text() or "" for page in reader.pages]
    dump = "\n".join(f"\n===== {i} =====\n{text}" for i, text in enumerate(pages, 1))
    (directory / f"report-{index}.txt").write_text(dump, encoding="utf-8")
    print(f"REPORT {index} {path.name} | {len(pages)} pages | {sum(bool(p.strip()) for p in pages)} text pages")
    print("\n".join(line.strip() for line in dump.splitlines()[:125] if line.strip())[:6200])
