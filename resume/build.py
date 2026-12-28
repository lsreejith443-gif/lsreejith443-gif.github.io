"""Build a single-column A4 resume. Edit resume.json, then run this file."""
import json
from io import BytesIO
from pathlib import Path
from html import escape

from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parent
WIDTH, HEIGHT = A4
MARGIN = 41
INK, BLUE = "#182333", "#15476B"


def link(label, url):
    if not url.startswith(("https://", "mailto:")):
        raise ValueError(f"Use an HTTPS or email link for {label}")
    return f'<a href="{escape(url)}" color="{BLUE}"><u>{escape(label)}</u></a>'


def render(data, size, gap):
    stream = BytesIO()
    pdf = Canvas(stream, pagesize=A4, invariant=True)
    pdf.setTitle(data["name"] + " - Resume")
    pdf.setAuthor(data["name"])
    y = HEIGHT - 33

    def line(markup, font="Helvetica", pt=size, after=2, color=INK, bullet=False):
        nonlocal y
        style = ParagraphStyle("line", fontName=font, fontSize=pt, leading=pt * 1.28,
                               textColor=HexColor(color), leftIndent=12 if bullet else 0,
                               firstLineIndent=-10 if bullet else 0, splitLongWords=True)
        para = Paragraph(("- " if bullet else "") + markup, style)
        height = para.wrap(WIDTH - 2 * MARGIN, HEIGHT)[1]
        y -= height
        para.drawOn(pdf, MARGIN, y)
        y -= after

    def heading(text):
        nonlocal y
        y -= gap
        line(text.upper(), "Helvetica-Bold", size + 1, 3, BLUE)
        pdf.setStrokeColor(HexColor("#92A8B6"))
        pdf.setLineWidth(0.65)
        pdf.line(MARGIN, y, WIDTH - MARGIN, y)
        y -= 6

    line(escape(data["name"]), "Times-Bold", 29, 1)
    line(escape(data["location"]) + "  |  " + link(data["email"], "mailto:" + data["email"]))
    profiles = [link(url.removeprefix("https://").removeprefix("www.").rstrip("/"), url)
                for url in data["profiles"].values()]
    line("  |  ".join(profiles), pt=9.7)

    if data.get("summary"):
        y -= 9
        line(escape(data["summary"]))

    heading("Education")
    school = data["education"]
    line("<b>" + escape(school["college"]) + "</b>  |  " + escape(school["status"]))
    line(escape(school["degree"]))

    heading("Technical skills")
    for area, names in data["skills"].items():
        line("<b>" + escape(area) + "</b>  -  " + escape(names))

    for key, title in [("experience", "Experience"), ("projects", "Selected projects"),
                       ("hackathons", "Hackathons and awards")]:
        if not data.get(key):
            continue
        heading(title)
        for index, entry in enumerate(data[key]):
            if index:
                y -= gap * 0.65
            parts = ["<b>" + escape(entry["title"]) + "</b>"]
            if entry.get("tools"):
                parts.append(escape(entry["tools"]))
            parts.extend(link(name, url) for name, url in entry.get("links", {}).items())
            line("  |  ".join(parts), pt=size + 0.25, after=3)
            for point in entry["bullets"]:
                line(escape(point), bullet=True)

    if data.get("training"):
        heading("Training")
        for item in data["training"]:
            line("<b>" + escape(item["provider"]) + "</b>  -  " +
                 link(item["title"], item["url"]))
    pdf.save()
    return stream.getvalue(), y


if __name__ == "__main__":
    data = json.loads((ROOT / "resume.json").read_text(encoding="utf-8-sig"))
    for size in (11, 10.75, 10.5, 10.25, 10):
        for gap in (18, 16, 14, 12, 10, 8, 6):
            content, remaining = render(data, size, gap)
            if remaining >= 33:
                output = ROOT / "Sreejith-L-Resume.pdf"
                output.write_bytes(content)
                print(f"Built {output.name} at {size} pt with {remaining:.0f} pt bottom margin")
                raise SystemExit(0)
    raise SystemExit("Too much for one page. Shorten bullets or remove a lower-priority project. The old PDF is unchanged.")
