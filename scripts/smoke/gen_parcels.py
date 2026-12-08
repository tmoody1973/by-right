"""Write fake parcel CSVs for the Milestone 0 load test. Not real data."""
import csv
import random
import sys
from pathlib import Path

DISTRICTS = [f"TESTD{i:02d}" for i in range(1, 17)]


def main(n: int = 150_000, out: str = "data/raw/smoke/csv") -> None:
    random.seed(0)
    d = Path(out)
    d.mkdir(parents=True, exist_ok=True)
    with open(d / "districts.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["name:ID(District)"])
        w.writerows([name] for name in DISTRICTS)
    with open(d / "parcels.csv", "w", newline="") as fp, open(d / "in_district.csv", "w", newline="") as fr:
        wp, wr = csv.writer(fp), csv.writer(fr)
        wp.writerow(["taxkey:ID(Parcel)", "address", "lot_area_sf:int", "lat:float", "lon:float",
                     "vacant:boolean", "city_owned:boolean"])
        wr.writerow([":START_ID(Parcel)", ":END_ID(District)"])
        for i in range(n):
            taxkey = f"{i:010d}"
            wp.writerow([taxkey, f"{random.randint(100, 9999)} N TEST ST", random.randint(1_200, 20_000),
                         round(random.uniform(42.92, 43.19), 6), round(random.uniform(-88.07, -87.86), 6),
                         str(random.random() < 0.05).lower(), str(random.random() < 0.02).lower()])
            wr.writerow([taxkey, random.choice(DISTRICTS)])
    counts = {name: sum(1 for _ in open(d / name)) for name in ("parcels.csv", "districts.csv", "in_district.csv")}
    assert counts == {"parcels.csv": n + 1, "districts.csv": 17, "in_district.csv": n + 1}, counts
    print(counts)


if __name__ == "__main__":
    main(*(int(a) for a in sys.argv[1:2]))
