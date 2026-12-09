"""Draft the review sheets from the zoning code PDFs. Every row is written with
`checked` empty; nothing here reaches the vault until a person checks it.

Run: .venv/bin/python -I scripts/draft_rules_current.py
Refuses to overwrite a sheet that already has a checked row.
"""
import csv
import re
import sys
from pathlib import Path

import pdfplumber

RAW = Path("data/raw/city")
OUT = Path("data/review")
SUB5_PAGE_OFFSET = 770  # printed page = PDF page + 770 (PDF p3 is printed -773-)
SUB2_PAGE_OFFSET = 660

# Table 295-503-1, PDF page 3: nine columns, some covering several districts.
USE_COLUMNS = [
    ("RS1-RS5", ["RS1", "RS2", "RS3", "RS4", "RS5"]),
    ("RS6", ["RS6"]),
    ("RT1-RT2", ["RT1", "RT2"]),
    ("RT3", ["RT3"]),
    ("RT4-RT5", ["RT4"]),  # RT5 is in the code but not in scope: no parcels in MPROP
    ("RM1-RM2", ["RM1", "RM2"]),
    ("RM3-RM7", ["RM3", "RM4", "RM5", "RM6", "RM7"]),
    ("R01", ["RO1"]),
    ("R02", ["RO2"]),
]
USES = [
    "Single-family dwelling",
    "Two-family dwelling",
    "Multi-family dwelling",
    "Attached single-family dwelling",
    "Accessory dwelling unit",
]
STATUS = {"Y": "permitted", "L": "limited", "S": "special", "N": "prohibited"}
LEGEND = (
    'Legend, s. 295-503-1, printed p. 772: "Y" indicates a permitted use; "L" indicates '
    'a limited use; "S" indicates a special use; "N" indicates a prohibited use.'
)


def limited_note(use: str, district: str) -> str:
    """Pointer to the limited use standard that applies, quoted from s. 295-503-2 (printed p. 777-778)."""
    if use == "Two-family dwelling":
        return ('Limited use standard s. 295-503-2-a: "The premises was legally established and occupied as a '
                '2-family dwelling as of October 1, 2002. If this standard is not met, a 2-family dwelling is a prohibited use."')
    if use == "Multi-family dwelling":
        if district in ("RT1", "RT2", "RT3"):
            return ('Limited use standard s. 295-503-2-b-1: "In an RT1 to RT3 district, the premises was legally established '
                    'and occupied as a multi-family dwelling as of October 1, 2002. If this standard is not met, a multi-family '
                    'dwelling is a prohibited use."')
        if district == "RT4":
            return ('Limited use standard s. 295-503-2-b-2: "In the RT4 district, not more than 4 dwelling units shall be '
                    'permitted in a single building. If this standard is not met, a multi-family dwelling is a prohibited use."')
    if use == "Attached single-family dwelling":
        if district in ("RT1", "RT2", "RT3"):
            return ('Limited use standard s. 295-503-2-c-1: "In an RT1 to RT3 district, not more than 2 dwelling units may be '
                    'attached to each other. If this standard is not met, an attached single-family dwelling is a prohibited use."')
        if district == "RT4":
            return ('Limited use standard s. 295-503-2-c-2: "In the RT4 district, not more than 4 single-family dwellings '
                    'may be attached to one another."')
    if use == "Accessory dwelling unit":
        return "Limited use standards s. 295-503-2-f (f-1 onward), printed p. 778; not quoted here."
    return "Limited use: no matching standard found in s. 295-503-2 by this script; check."


def use_rows(pdf: pdfplumber.PDF) -> list[dict]:
    text = pdf.pages[2].extract_text()
    rows, legend_used = [], set()
    for use in USES:
        m = re.search(rf"^{re.escape(use)} ((?:[YLSN] ){{8}}[YLSN])$", text, re.M)
        if not m:
            sys.exit(f"use row not found on PDF page 3: {use}")
        for (heading, districts), letter in zip(USE_COLUMNS, m.group(1).split()):
            for d in districts:
                notes = [f'Column heading "{heading}".']
                if letter == "L":
                    notes.append(limited_note(use, d))
                if letter not in legend_used:
                    legend_used.add(letter)
                    notes.append(LEGEND)
                rows.append(dict(district=d, use=use, kind="use", status=STATUS[letter], metric="", value="",
                                 unit="", section="295-503-1", page=3 + SUB5_PAGE_OFFSET, note=" ".join(notes)))
    return rows


# Table 295-505-2. Column x positions and row y ranges were read from the word
# positions printed in the Milestone 1 Task 1 extraction.
DIM_PAGES = {
    14: dict(cols={"RS1": 257, "RS2": 300, "RS3": 346, "RS4": 389, "RS5": 431, "RS6": 473,
                   "RT1": 515, "RT2": 557, "RT3": 599, "RT4": 649},
             rows={"min_lot_area_detached_sf": (119, 136), "min_lot_area_attached_sf": (154, 171),
                   "min_lot_width_detached_ft": (202, 218), "min_lot_width_attached_ft": (231, 248),
                   "min_lot_area_per_unit_sf": (279, 295)}),
    16: dict(cols={"RM1": 289, "RM2": 346, "RM3": 400, "RM4": 448, "RM5": 496, "RM6": 544, "RM7": 592,
                   "RO1": 639, "RO2": 687},
             rows={"min_lot_area_detached_sf": (121, 138), "min_lot_area_attached_sf": (147, 163),
                   "min_lot_width_detached_ft": (183, 202), "min_lot_width_attached_ft": (211, 227),
                   "min_lot_area_per_unit_sf": (250, 292)}),
}
ROW_LABEL = {
    "min_lot_area_detached_sf": "Lot area, minimum (sq. ft.) detached housing",
    "min_lot_area_attached_sf": "Lot area, minimum (sq. ft.) attached housing",
    "min_lot_width_detached_ft": "Lot width, minimum (ft.) detached housing",
    "min_lot_width_attached_ft": "Lot width, minimum (ft.) attached housing",
    "min_lot_area_per_unit_sf": "Lot area per dwelling unit, minimum (sq. ft.) ***",
}
FOOTNOTE = ('Row label carries footnote ***: "Accessory dwelling units shall not be included in lot area per '
            'dwelling unit calculations."')
BAND = 18  # half-width, in points, of the strip of page read for one column


def dim_rows(pdf: pdfplumber.PDF) -> list[dict]:
    rows = []
    for page_no, spec in DIM_PAGES.items():
        words = pdf.pages[page_no - 1].extract_words(x_tolerance=1.5)
        for metric, (y0, y1) in spec["rows"].items():
            in_row = [w for w in words if y0 <= w["top"] <= y1 and w["x0"] > 240]
            for district, x in spec["cols"].items():
                cell = [w["text"] for w in sorted(in_row, key=lambda w: (round(w["top"]), w["x0"]))
                        if abs(w["x0"] - x) <= BAND]
                notes = [f'Row "{ROW_LABEL[metric]}", column "{district.replace("RO", "R0")}".']
                value = ""
                if len(cell) == 1 and re.fullmatch(r"[\d,]+", cell[0]):
                    value = int(cell[0].replace(",", ""))
                elif cell == ["none"]:
                    notes.append('Cell reads "none". Left blank: "none" is not a number.')
                elif not cell and any(w["text"] == "applicable" for w in in_row):
                    notes.append('Cell reads "not applicable", printed once across the single-family columns as extracted. Left blank.')
                elif not cell:
                    notes.append("No text found in this cell by the script. Left blank; check the page.")
                else:
                    notes.append(f'Cell is not a single number. Words found in the column strip: "{" ".join(cell)}". '
                                 f"Left blank; read the cell on PDF page {page_no}.")
                if metric == "min_lot_area_per_unit_sf":
                    notes.append(FOOTNOTE)
                rows.append(dict(district=district, use="", kind="dimension", status="", metric=metric, value=value,
                                 unit="sf" if metric.endswith("_sf") else "ft", section="295-505-2",
                                 page=page_no + SUB5_PAGE_OFFSET, note=" ".join(notes)))
    return rows


def definitions(pdf: pdfplumber.PDF) -> list[dict]:
    lines = []  # (printed page, line), page header and footer lines dropped
    for i, page in enumerate(pdf.pages, 1):
        for line in (page.extract_text() or "").split("\n")[1:-1]:
            lines.append((i + SUB2_PAGE_OFFSET, line))
    out = []
    for use in USES:
        start = next((k for k, (_, ln) in enumerate(lines)
                      if re.match(rf"^\d+\. {re.escape(use.upper())} means", ln)), None)
        if start is None:
            out.append(dict(use=use, definition="", section="295-201", page="", checked="",
                            note="Definition not found by the script. Left blank."))
            continue
        end = next(k for k in range(start + 1, len(lines)) if re.match(r"^\d+\. [A-Z]", lines[k][1]))
        number = lines[start][1].split(".")[0]
        pages = sorted({p for p, _ in lines[start:end]})
        out.append(dict(use=use, definition=" ".join(ln for _, ln in lines[start:end]), section="295-201",
                        page=pages[0], checked="",
                        note=f"Definition number {number} in s. 295-201, quoted as extracted (line breaks joined)."
                             + (f" Runs onto printed p. {pages[-1]}." if len(pages) > 1 else "")))
    return out


SECTIONS = [
    dict(section="295-503-1", title="RESIDENTIAL DISTRICTS USE TABLE", page=773,
         summary="Table listing each land use and whether it is a permitted, limited, special or prohibited use in each "
                 "residential district. Its legend is in s. 295-503-1 on printed p. 772.",
         note='Title as printed above the table (extracted as "RESIDENTIAL DISTR ICTS USE TABLE"). Summary drafted by Claude.'),
    dict(section="295-503-2", title="LIMITED USE STANDARDS", page=777,
         summary="Standards a use marked limited must meet in a residential district. Some standards state that the use is "
                 "prohibited when the standard is not met.",
         note="Summary drafted by Claude. No rule row cites this section directly; limited-use rows quote it in their notes."),
    dict(section="295-505-2", title="PRINCIPAL BUILDING DESIGN STANDARDS", page=784,
         summary="Table of standards for principal buildings in each residential district, including minimum lot area, "
                 "minimum lot width and minimum lot area per dwelling unit. The single-family and two-family districts are on "
                 "printed p. 784 and the multi-family and residence and office districts on printed p. 786.",
         note="Title as printed above the table. Summary drafted by Claude. Rows on setbacks, height, lot coverage and floor area are not modeled."),
]


def write(name: str, fields: list[str], rows: list[dict]) -> None:
    path = OUT / name
    if path.exists():
        with path.open(newline="") as f:
            if any((r.get("checked") or "").strip() for r in csv.DictReader(f)):
                sys.exit(f"{path} has checked rows; not overwriting")
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows({**{k: "" for k in fields}, **r} for r in rows)


def main() -> None:
    order = {d: i for i, d in enumerate(  # review order: RT and RM first, then RS, then RO
        ["RT1", "RT2", "RT3", "RT4", "RM1", "RM2", "RM3", "RM4", "RM5", "RM6", "RM7",
         "RS1", "RS2", "RS3", "RS4", "RS5", "RS6", "RO1", "RO2"])}
    with pdfplumber.open(RAW / "zoning-ch295-sub5.pdf") as sub5:
        rules = sorted(use_rows(sub5) + dim_rows(sub5), key=lambda r: (order[r["district"]], r["kind"] != "use"))
    with pdfplumber.open(RAW / "zoning-ch295-sub2.pdf") as sub2:
        uses = definitions(sub2)
    write("rules-current.csv", "district,use,kind,status,metric,value,unit,section,page,note,checked".split(","), rules)
    write("uses.csv", "use,definition,section,page,note,checked".split(","), uses)
    write("sections.csv", "section,title,summary,page,note,checked".split(","), SECTIONS)
    print(f"rules-current.csv: {len(rules)} rows, {sum(r['kind'] == 'dimension' and r['value'] == '' for r in rules)} "
          f"dimension rows left blank; uses.csv: {len(uses)}; sections.csv: {len(SECTIONS)}")


if __name__ == "__main__":
    main()
