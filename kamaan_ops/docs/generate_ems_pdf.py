"""SUPERSEDED (2026-07-15) — do not use. See docs/OPS-CLEANUP-PLAN.md at repo root.

Generate EMS_SYSTEM_FLOW_REPORT.pdf from EMS_SYSTEM_FLOW_REPORT.md (simple layout).
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

try:
    import fpdf
    from fpdf import FPDF
except ImportError:
    print("Install fpdf2: pip install fpdf2", file=sys.stderr)
    sys.exit(1)


def ascii_safe(s: str) -> str:
    """Core fonts are Latin-1; normalize common Unicode from Markdown."""
    repl = {
        "\u2014": "-",
        "\u2013": "-",
        "\u2192": "->",
        "\u2022": "*",
        "\u00a0": " ",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
    }
    for a, b in repl.items():
        s = s.replace(a, b)
    return s.encode("ascii", "replace").decode("ascii")


class PDF(FPDF):
    def __init__(self, footer_font: str = "Helvetica", footer_italic: bool = True) -> None:
        super().__init__()
        self._footer_font = footer_font
        self._footer_italic = footer_italic

    def footer(self) -> None:
        self.set_y(-15)
        self.set_font(self._footer_font, "I" if self._footer_italic else "", 8)
        self.set_text_color(100, 100, 100)
        self.cell(0, 10, f"Page {self.page_no()}", align="C")


def strip_md(s: str) -> str:
    s = re.sub(r"\*\*(.+?)\*\*", r"\1", s)
    s = re.sub(r"`([^`]+)`", r"\1", s)
    return s.strip()


def main() -> None:
    base = Path(__file__).resolve().parent
    md_path = base / "EMS_SYSTEM_FLOW_REPORT.md"
    out_path = base / "EMS_SYSTEM_FLOW_REPORT.pdf"

    text = md_path.read_text(encoding="utf-8")
    lines = text.splitlines()

    font_dir = Path(fpdf.__file__).resolve().parent / "font"
    dejavu = font_dir / "DejaVuSans.ttf"
    dejavu_bold = font_dir / "DejaVuSans-Bold.ttf"
    dejavu_italic = font_dir / "DejaVuSans-Oblique.ttf"
    body_font = "Helvetica"
    has_italic = False
    if dejavu.exists():
        body_font = "DejaVu"
        if dejavu_italic.exists():
            pdf = PDF(footer_font=body_font, footer_italic=True)
            pdf.add_font(body_font, "I", str(dejavu_italic))
            has_italic = True
        else:
            pdf = PDF(footer_font=body_font, footer_italic=False)
            has_italic = False
        pdf.add_font(body_font, "", str(dejavu))
        pdf.add_font(body_font, "B", str(dejavu_bold))
    else:
        pdf = PDF()
        has_italic = True

    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.set_left_margin(14)
    pdf.set_right_margin(14)
    pdf.add_page()
    pdf.set_font(body_font, size=10)

    def mc(w: float, h: float, txt: str) -> None:
        t = txt if txt else " "
        pdf.set_x(pdf.l_margin)
        pdf.multi_cell(w=w, h=h, text=t, new_x="LMARGIN", new_y="NEXT")

    for raw in lines:
        line = raw.rstrip()
        if not line:
            pdf.ln(4)
            continue

        if line.startswith("# "):
            pdf.set_font(body_font, "B", 16)
            mc(0, 8, ascii_safe(strip_md(line[2:])))
            pdf.ln(2)
            pdf.set_font(body_font, size=10)
            continue
        if line.startswith("## "):
            pdf.set_font(body_font, "B", 13)
            mc(0, 7, ascii_safe(strip_md(line[3:])))
            pdf.ln(1)
            pdf.set_font(body_font, size=10)
            continue
        if line.startswith("### "):
            pdf.set_font(body_font, "B", 11)
            mc(0, 6, ascii_safe(strip_md(line[4:])))
            pdf.ln(1)
            pdf.set_font(body_font, size=10)
            continue

        if line.startswith("|") and "---" not in line:
            pdf.set_font(body_font, size=9)
            clean = ascii_safe(strip_md(line.replace("|", " ").strip()))
            if re.match(r"^[-:]+$", clean.replace(" ", "")):
                pdf.set_font(body_font, size=10)
                continue
            mc(0, 5, clean)
            pdf.set_font(body_font, size=10)
            continue

        if line.startswith("---"):
            pdf.ln(2)
            continue
        if line.startswith("*") and line.endswith("*") and not line.startswith("**"):
            if has_italic:
                pdf.set_font(body_font, "I", 10)
            else:
                pdf.set_font(body_font, size=10)
            mc(0, 5, ascii_safe(strip_md(line.strip("* "))))
            pdf.set_font(body_font, size=10)
            pdf.ln(1)
            continue

        mc(0, 5, ascii_safe(strip_md(line)))

    pdf.output(str(out_path))
    print(f"Wrote {out_path}")


if __name__ == "__main__":
    main()
