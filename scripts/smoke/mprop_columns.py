"""Report MPROP's columns and raw zoning values. Run with: python -I mprop_columns.py data/raw/city/mprop.csv"""
import sys

import pandas as pd

KEYWORDS = ("ZON", "LOT", "AREA", "LAND", "USE", "OWNER", "UNIT", "TAX", "ADDR", "FRONT")
PRD_CODES = ([f"RS{i}" for i in range(1, 6)] + [f"RT{i}" for i in range(1, 5)]
             + [f"RM{i}" for i in range(1, 8)] + ["RO1", "RO2"])


def main(path: str) -> None:
    df = pd.read_csv(path, dtype=str, keep_default_na=False)
    print(f"rows: {len(df)}\ncolumns ({len(df.columns)}): {', '.join(df.columns)}\n")
    for col in (c for c in df.columns if any(k in c.upper() for k in KEYWORDS)):
        filled = df[col][df[col].str.strip() != ""]
        if "OWNER" in col.upper():  # never print owner details
            print(f"{col}: {len(filled)} non-blank (values not shown)")
        else:
            print(f"{col}: {len(filled)} non-blank; samples: {filled.drop_duplicates().head(5).tolist()}")
    if "ZONING" not in df.columns:
        print("\nno ZONING column; stopping before the zoning tables")
        return
    raw = df["ZONING"].value_counts(dropna=False)
    print(f"\ndistinct raw ZONING values: {len(raw)}")
    print(raw.to_string())
    trimmed = df["ZONING"].str.strip().value_counts()
    counts = {code: int(trimmed.get(code, 0)) for code in PRD_CODES}
    print("\nPRD residential codes:", counts, "\ntotal:", sum(counts.values()))
    others = {v: int(n) for v, n in trimmed.items() if v[:2] in ("RS", "RT", "RM", "RO") and v not in PRD_CODES}
    print("other values starting RS/RT/RM/RO:", others)
    print("values that differ only by whitespace or case from a PRD code:",
          sorted({repr(v) for v in raw.index if v.strip().upper() in PRD_CODES and v not in PRD_CODES}))


if __name__ == "__main__":
    main(sys.argv[1])
