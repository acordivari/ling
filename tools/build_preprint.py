#!/usr/bin/env python3
"""Build the preprint PDF from note/independent-control-sharma2024.md.

At build time only (the source file is not modified): the internal **Status**
block is replaced by an author block, and the author/code line is split into
two paragraphs. Pipeline: pandoc (gfm -> html5, print stylesheet embedded) ->
headless Google Chrome print-to-pdf. Output: note/independent-control-sharma2024.pdf
"""
import re, subprocess, sys, tempfile, pathlib, datetime

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "note" / "independent-control-sharma2024.md"
OUT = ROOT / "note" / "independent-control-sharma2024.pdf"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
DATE = datetime.date.today().isoformat()

AUTHOR_BLOCK = f"""Andrew Cordivari · Independent Researcher · andrew.cordivari@gmail.com

Preprint, {DATE}. Not peer reviewed.

Code and data: `github.com/acordivari/ling`, tag `preprint-v1` (MIT, public).
Every input is fetched from the original authors' own deposits and none is
redistributed (§8); every statistic is deterministic and reproduces
byte-for-byte."""

CSS = """
@page { size: A4; margin: 22mm 20mm; }
body { font-family: "Times New Roman", Times, serif; font-size: 11pt; line-height: 1.38; color: #000; }
h1 { font-size: 17pt; line-height: 1.25; margin: 0 0 10pt; }
h2 { font-size: 13.5pt; margin: 18pt 0 6pt; page-break-after: avoid; }
h3 { font-size: 12pt; margin: 14pt 0 4pt; page-break-after: avoid; }
p { margin: 0 0 7pt; text-align: justify; hyphens: auto; }
table { border-collapse: collapse; font-size: 9.5pt; margin: 8pt 0 10pt; page-break-inside: avoid; width: 100%; }
th, td { border-top: 0.5pt solid #000; border-bottom: 0.5pt solid #000; padding: 2pt 5pt; text-align: left; vertical-align: top; }
thead th { border-bottom: 1pt solid #000; }
code { font-family: Menlo, "Courier New", monospace; font-size: 9pt; }
pre { font-size: 8.5pt; background: #f4f4f4; padding: 6pt; white-space: pre-wrap; word-break: break-word; page-break-inside: avoid; }
blockquote { margin: 6pt 0 6pt 14pt; padding-left: 8pt; border-left: 1.5pt solid #888; }
a { color: #000; text-decoration: none; }
"""

md = SRC.read_text()
status = re.search(r"\n\*\*Status: DRAFT.*?\*\*\n\nAuthor: Andrew Cordivari\nCode and data:.*?byte-for-byte\.\n", md, re.S)
if not status:
    sys.exit("status/author block not found; layout of the source changed")
md = md[: status.start()] + "\n" + AUTHOR_BLOCK + "\n" + md[status.end():]

with tempfile.TemporaryDirectory() as tmp:
    tmp = pathlib.Path(tmp)
    (tmp / "print.css").write_text(CSS)
    (tmp / "ms.md").write_text(md)
    subprocess.run(["pandoc", str(tmp / "ms.md"), "-f", "gfm", "-t", "html5", "-s",
                    "--css", str(tmp / "print.css"), "--embed-resources",
                    "--metadata", "title=", "-o", str(tmp / "ms.html")],
                   check=True, stderr=subprocess.DEVNULL)
    html = (tmp / "ms.html").read_text()
    html = re.sub(r'<header id="title-block-header">.*?</header>', "", html, flags=re.S)
    (tmp / "ms.html").write_text(html)
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                    f"--print-to-pdf={OUT}", f"file://{tmp / 'ms.html'}"],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

pages = len(re.findall(rb"/Type\s*/Page[^s]", OUT.read_bytes()))
print(f"wrote {OUT.relative_to(ROOT)}  ({OUT.stat().st_size // 1024} KB, {pages} pages)")
