"""Draft the commercial-district review sheets from Subchapter 6 of the zoning code.
Every row is written with `checked` empty; nothing here reaches the vault until a person checks it.

Run: .venv/bin/python -I scripts/draft_rules_commercial.py
The section summaries in sections-commercial.csv were added by hand after this ran.
Refuses to overwrite a sheet that already has a checked row, and refuses a PDF other than the one recorded.
"""
import csv
import hashlib
import re
import sys
from pathlib import Path

import pdfplumber

PDF = Path("data/raw/city/zoning-ch295-sub6.pdf")
PDF_SHA256 = "198a9062664ed8499838570152f0111392dd126366a4950b0dd3e28f32362f24"
OUT = Path("data/review")
ZONES = ["NS1", "NS2", "LB1", "LB2", "LB3", "RB1", "RB2", "CS"]  # column order, printed on pp. 813 and 824
USES = ["Single-family dwelling", "Two-family dwelling", "Multi-family dwelling", "Attached single-family dwelling", "Accessory dwelling unit"]
STATUS = {"Y": "permitted", "L": "limited", "S": "special", "N": "prohibited"}
# PDF page -> printed page. Pages 13 and 14 are printed 822a and 822b, so the offset changes after page 12.
USE_TABLE = (2, 812)
STANDARDS = (6, 816)
DESIGN_TABLE = (16, 824)
# Rows of table 295-605-2 that hold one number or "none" per zone.
ROWS = [
    ("Lot area per dwelling unit, minimum (sq. ft.)", "min_lot_area_per_unit_sf", "sf"),
    ("Height, minimum (ft.)", "height_min_ft", "ft"),
    ("Height, maximum (ft.)", "height_max_ft", "ft"),
]
HEADER = ["district", "use", "kind", "status", "metric", "value", "unit", "section", "page", "condition_section", "condition", "note", "checked"]


def page_text(pdf, pdf_page: int, printed: int) -> str:
    text = pdf.pages[pdf_page - 1].extract_text() or ""
    if f"-{printed}-" not in text:
        sys.exit(f"PDF page {pdf_page} does not carry printed page number {printed}; stopping.")
    return text


def cells_after(text: str, label: str, pattern: str) -> list[str]:
    """The eight cells that follow a row label on its own line."""
    for line in text.split("\n"):
        if line.startswith(label):
            cells = re.findall(pattern, line[len(label):])
            if len(cells) == len(ZONES):
                return cells
    sys.exit(f'Row "{label}" was not found with {len(ZONES)} cells; stopping rather than guessing.')


def clause(text: str, start: str, end: str) -> str:
    """Text from one paragraph heading up to the next, on one line, without the page footer."""
    body = text[text.index(start):text.index(end)] if end in text else text[text.index(start):]
    body = re.sub(r"\n\d+/\d+/\d{4} -\d+-\s*$", "", body.strip())
    return " ".join(body.split())


def main() -> None:
    if hashlib.sha256(PDF.read_bytes()).hexdigest() != PDF_SHA256:
        sys.exit(f"{PDF} is not the file recorded in SOURCES.md; stopping.")
    rules_out, sections_out = OUT / "rules-commercial.csv", OUT / "sections-commercial.csv"
    for sheet in (rules_out, sections_out):
        if sheet.exists() and any(r.get("checked", "").strip() for r in csv.DictReader(sheet.open())):
            sys.exit(f"{sheet} has checked rows; refusing to overwrite.")

    with pdfplumber.open(PDF) as pdf:
        use_text = page_text(pdf, *USE_TABLE)
        std_text = page_text(pdf, *STANDARDS)
        std_next = page_text(pdf, STANDARDS[0] + 1, STANDARDS[1] + 1)
        design_text = page_text(pdf, *DESIGN_TABLE)

    dwellings = clause(std_text, "a. Single-family Dwelling, Two-family Dwelling", "b. Family Day Care Home.")
    adu = clause(std_text, "c. Accessory Dwelling Unit.", "\x00") + " " + clause(std_next.split("\n", 1)[1], "a residence which is", "d. Adult Family Home")
    refer = dict(zip(ZONES, cells_after(design_text, "Refer to design standards in subch. 5 for this residential district", r"R[A-Z]\d")))

    rows = []
    for use in USES:
        for zone, letter in zip(ZONES, cells_after(use_text, use, r"[YLSN]\b")):
            limited = letter == "L"
            section = ("295-603-2-c" if use == "Accessory dwelling unit" else "295-603-2-a") if limited else ""
            note = f'Table 295-603-1, column "{zone}", cell "{letter}".'
            if limited:
                note += f" Limited use standard s. {section} begins on printed p. {STANDARDS[1]}" + ("" if section.endswith("a") else f" and continues on p. {STANDARDS[1] + 1}") + "; quoted in full in the condition column."
            if use in ("Single-family dwelling", "Two-family dwelling"):
                note += f' Table 295-605-2, printed p. {DESIGN_TABLE[1]}, row "Refer to design standards in subch. 5 for this residential district", column "{zone}": "{refer[zone]}".'
            rows.append([zone, use, "use", STATUS[letter], "", "", "", "295-603-1", USE_TABLE[1], section,
                         (adu if section.endswith("c") else dwellings) if limited else "", note, ""])
    for label, metric, unit in ROWS:
        for zone, cell in zip(ZONES, cells_after(design_text, label, r"none|[\d,]+")):
            number = cell.replace(",", "") if cell != "none" else ""
            note = f'Table 295-605-2, part "Design Standards for Non-residential and Multi-family Principal Buildings", row "{label}", column "{zone}".'
            if not number:
                note += ' Cell reads "none". Left blank: "none" is not a number.'
            rows.append([zone, "", "dimension", "", metric, number, unit, "295-605-2", DESIGN_TABLE[1], "", "", note, ""])

    with rules_out.open("w", newline="") as f:
        csv.writer(f).writerows([HEADER] + sorted(rows, key=lambda r: (ZONES.index(r[0]), r[2] != "use")))
    with sections_out.open("w", newline="") as f:
        csv.writer(f).writerows([
            ["section", "title", "summary", "page", "note", "checked"],
            ["295-603-1", "COMMERCIAL DISTRICTS USE TABLE", "", USE_TABLE[1], "Title as printed above the table. Summary left blank for Tarik or a later draft. The table runs from printed p. 812 to p. 816.", ""],
            ["295-603-2", "LIMITED USE STANDARDS", "", STANDARDS[1], "Heading as printed. Summary left blank.", ""],
            ["295-605-2", "PRINCIPAL BUILDING DESIGN STANDARDS", "", DESIGN_TABLE[1], "Title as printed above table 295-605-2. Summary left blank.", ""],
        ])
    print(f"{len(rows)} rule rows -> {rules_out}; 3 section rows -> {sections_out}")


if __name__ == "__main__":
    main()
