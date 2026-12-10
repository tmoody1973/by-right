"""Build store/ from the CSVs in data/build with `relate import`, then add what import cannot:
map points, a point index, a tax-key index and vector indexes.

Builds into store.tmp/ and swaps it in only after every step succeeds, so a failed
build leaves the old store untouched. Run: python scripts/build_store.py
"""
import csv
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

import pandas as pd
import relate

from build_parcels import MPROP_DOWNLOADED

BUILD, STORE, TMP, REPORT = Path("data/build"), Path("store"), Path("store.tmp"), Path("docs/store-report.json")
NODES = ["District", "Scenario", "Use", "Section", "Rule"]
RELS = ["FOR_DISTRICT", "FOR_USE", "IN_SCENARIO", "CITES"]
VECTOR_OPTIONS = "OPTIONS {indexConfig: {`vector.dimensions`: 384, `vector.similarity_function`: 'cosine'}}"


def write_sources(build: Path) -> None:
    """The dates the app shows with every answer, stored in the graph beside the data they describe."""
    permits = json.loads((build / "permits_report.json").read_text())
    with (build / "sources.csv").open("w", newline="") as f:
        csv.writer(f).writerows([["name:ID(Source)", "downloaded:date", "through:date"],
                                 ["mprop", MPROP_DOWNLOADED, ""], ["permits", permits["downloaded"], permits["through"]],
                                 ["for_sale", json.loads((build / "for_sale_report.json").read_text())["read"], ""]])


def write_districts(build: Path) -> Path:
    """The zones from the vault (rules loaded) plus every other zone code a lot carries (rules not loaded, no rules attached)."""
    with (build / "law" / "District.csv").open(newline="") as f:
        head, *law = list(csv.reader(f))
    loaded = {row[0] for row in law}
    others = sorted(set(pd.read_csv(build / "parcels_check.csv", usecols=["district"]).district) - loaded)
    out = build / "districts_all.csv"
    with out.open("w", newline="") as f:
        csv.writer(f).writerows([head + ["rules_loaded:boolean"]] + [row + ["true"] for row in law]
                                + [[name, "", f"Zoning code {name}, as MPROP records it. Rules not loaded.", "false"] for name in others])
    return out


def import_csvs(build: Path, target: Path) -> dict:
    write_sources(build)
    args = ["relate", "import", "--database", str(target), "--json", "--nodes", f"Parcel={build / 'parcels.csv'}"]
    for label in NODES:
        args += ["--nodes", f"{label}={write_districts(build) if label == 'District' else build / 'law' / (label + '.csv')}"]
    args += ["--nodes", f"Permit={build / 'permits.csv'}", "--nodes", f"Source={build / 'sources.csv'}"]
    args += ["--relationships", f"IN_DISTRICT={build / 'in_district.csv'}"]
    args += ["--relationships", f"ON_PARCEL={build / 'permit_on_parcel.csv'}"]
    for rel in RELS:
        args += ["--relationships", f"{rel}={build / 'law' / (rel + '.csv')}"]
    done = subprocess.run(args, capture_output=True, text=True)
    if done.returncode != 0:
        raise RuntimeError(f"relate import failed (exit {done.returncode}): {done.stderr.strip() or done.stdout.strip()}")
    return json.loads(done.stdout)


def add_points_and_indexes(target: Path, build: Path = BUILD) -> None:
    conn = relate.connect(str(target))
    try:
        with (build / "for_sale.csv").open(newline="") as f:  # under 100 rows, one small statement each
            for row in csv.DictReader(f):
                conn.execute("MATCH (p:Parcel {taxkey: $taxkey}) SET p.for_sale = true, p.for_sale_pending = $pending, p.for_sale_listed = $listed",
                             {"taxkey": row["taxkey"], "pending": row["pending"] == "True", "listed": row["listed"]})
        conn.commit()
        districts = [r["name"] for r in conn.execute("MATCH (d:District) RETURN d.name AS name ORDER BY name", {}).fetchall()]
        for name in districts:  # one district per statement: the largest is about 32,000 parcels, under Relate's 100,000 limit
            conn.execute("""MATCH (p:Parcel)-[:IN_DISTRICT]->(:District {name: $name}) WHERE p.lat IS NOT NULL
                            SET p.location = point({latitude: p.lat, longitude: p.lon})""", {"name": name})
            conn.commit()
        for statement in (
            "CREATE POINT INDEX parcel_location FOR (p:Parcel) ON (p.location)",
            "CREATE INDEX parcel_taxkey FOR (p:Parcel) ON (p.taxkey)",
            f"CREATE VECTOR INDEX section_embedding FOR (s:Section) ON (s.embedding) {VECTOR_OPTIONS}",
            f"CREATE VECTOR INDEX use_embedding FOR (u:Use) ON (u.embedding) {VECTOR_OPTIONS}",
        ):
            conn.execute(statement, {})
            conn.commit()
    finally:
        conn.close()


def report(build: Path) -> dict:
    """Counts made with pandas from the build CSVs, for the tests to compare the graph against."""
    p = pd.read_csv(build / "parcels_check.csv", dtype={"taxkey": str})
    locations = pd.read_csv(build / "parcels.csv", usecols=["lat:float"])
    money = pd.read_csv(build / "parcels.csv", usecols=["assessed_total:int", "exempt_total:int", "assessment_year:int"])
    loaded = pd.read_csv(build / "law" / "District.csv").iloc[:, 0]
    two_family_ok = set()
    for sheet in ("rules-current.csv", "rules-commercial.csv"):
        with open(f"data/review/{sheet}", newline="") as f:
            two_family_ok |= {r["district"] for r in csv.DictReader(f)
                              if r["use"] == "Two-family dwelling" and r["status"] == "permitted" and r["checked"].strip().lower() in ("y", "yes")}
    return {
        "mprop_downloaded": MPROP_DOWNLOADED,
        "parcels": len(p),
        "parcels_rules_loaded": int(p.district.isin(loaded).sum()),
        "parcels_rules_not_loaded": int((~p.district.isin(loaded)).sum()),
        "assessed": {"total": int(money["assessed_total:int"].sum()), "exempt": int(money["exempt_total:int"].sum()),
                     "held": int(money["assessed_total:int"].notna().sum()),
                     "first": int(money["assessment_year:int"].min()), "last": int(money["assessment_year:int"].max())},
        "per_district": {k: int(v) for k, v in p.district.value_counts().sort_index().items()},
        "vacant": int(p.vacant.sum()),
        "city_owned": int(p.city_owned.sum()),
        "condo": int(p.condo.sum()),
        "lot_area_unreliable": int(p.lot_area_unreliable.sum()),
        "vacant_and_city_owned": int((p.vacant & p.city_owned).sum()),
        "no_lot_area": int(p.lot_area_sf.isna().sum()),
        "no_location": int(locations["lat:float"].isna().sum()),
        "permits": json.loads((build / "permits_report.json").read_text()),
        "for_sale": json.loads((build / "for_sale_report.json").read_text()),
        "reverse_search_two_family_permitted_vacant_city_owned": int((p.vacant & p.city_owned & p.district.isin(two_family_ok)).sum()),
    }


def swap(new: Path, store: Path) -> None:
    """Put `new` in place of `store`. The old store is moved aside first and deleted only once the new one is in place."""
    old = store.with_name(store.name + ".old")
    if old.exists():
        shutil.rmtree(old)
    if store.exists():
        store.rename(old)
    try:
        new.rename(store)
    except Exception:
        if old.exists():
            old.rename(store)
        raise
    shutil.rmtree(old, ignore_errors=True)


def main() -> None:
    if TMP.exists():
        shutil.rmtree(TMP)
    try:
        start = time.perf_counter()
        imported = import_csvs(BUILD, TMP) or {}
        import_seconds = time.perf_counter() - start
        add_points_and_indexes(TMP)
        seconds = time.perf_counter() - start
        out = report(BUILD)  # before the swap: if this fails, the old store and old report stay as a matching pair
    except Exception:
        shutil.rmtree(TMP, ignore_errors=True)
        raise
    # Keep every file import wrote: Relate recognises a store by its .relate.lock markers (root and wal/).
    swap(TMP, STORE)
    out["store_bytes"] = sum(f.stat().st_size for f in STORE.rglob("*") if f.is_file())
    REPORT.write_text(json.dumps(out, indent=2) + "\n")
    print(json.dumps({"import_seconds": round(import_seconds, 2), "total_seconds": round(seconds, 2),
                      "import_summary": {k: imported[k] for k in imported if k in ("nodes", "relationships", "rejected", "elapsed_ms")},
                      **out}, indent=1))


if __name__ == "__main__":
    sys.exit(main())
