"""Vector smoke test: embed ten fake sentences, write import CSVs, then search. Not real data."""
import csv
import json
import sys
import time
from pathlib import Path

TOPICS = ["a made-up topic", "baking sourdough bread", "repairing a bicycle tire", "orbiting weather satellites",
          "training a sheepdog", "tuning a piano", "growing tomatoes indoors", "sailing across a lake",
          "knitting a wool scarf", "brewing green tea"]
SENTENCES = [f"Test sentence {i} about {t}" for i, t in enumerate(TOPICS)]
QUERY = """
MATCH (s:Section)
SEARCH s IN (VECTOR INDEX section_embedding FOR $q LIMIT 3) SCORE AS score
MATCH (r:Rule)-[:CITES]->(s)
RETURN s.name AS section, r.name AS rule, score ORDER BY score DESC
"""
FALLBACK = """
CALL db.index.vector.queryNodes('section_embedding', 3, $q) YIELD node, score
MATCH (r:Rule)-[:CITES]->(node)
RETURN node.name AS section, r.name AS rule, score ORDER BY score DESC
"""


def main(out: str = "data/raw/smoke/csv") -> list[float]:
    from fastembed import TextEmbedding

    t0 = time.time()
    vectors = [v.tolist() for v in TextEmbedding("BAAI/bge-small-en-v1.5").embed(SENTENCES)]
    print(f"model load + embed: {time.time() - t0:.1f}s")
    assert len(vectors) == 10 and all(len(v) == 384 for v in vectors)
    d = Path(out)
    with open(d / "sections.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["name:ID(Section)", "title", "embedding:vector{coordinateType:float,dimensions:384}"])
        w.writerows([f"TESTS{i}", SENTENCES[i], ";".join(map(str, v))] for i, v in enumerate(vectors))
    with open(d / "rules.csv", "w", newline="") as f:
        csv.writer(f).writerows([["name:ID(Rule)"]] + [[f"TESTR{i}"] for i in range(10)])
    with open(d / "cites.csv", "w", newline="") as f:
        csv.writer(f).writerows([[":START_ID(Rule)", ":END_ID(Section)"]] + [[f"TESTR{i}", f"TESTS{i}"] for i in range(10)])
    (d / "query_vector.json").write_text(json.dumps(vectors[3]))
    return vectors[3]


def search(store: str = "data/raw/smoke/vecstore", out: str = "data/raw/smoke/csv") -> None:
    import relate

    q = json.loads((Path(out) / "query_vector.json").read_text())
    conn = relate.connect(store, read_only=True)
    try:
        for label, stmt in (("SEARCH", QUERY), ("queryNodes", FALLBACK)):
            try:
                rows = conn.execute(stmt, {"q": q}).fetchall()
                print(label, rows)
                assert len(rows) == 3 and rows[0]["section"] == "TESTS3" and rows[0]["rule"] == "TESTR3", rows
                assert rows[0]["score"] == max(r["score"] for r in rows)
            except Exception as e:  # report which form is refused, keep going
                print(label, "FAILED:", type(e).__name__, str(e)[:300])
        try:
            rows = conn.execute(QUERY, {"q": q[:-1]}).fetchall()
            print("383-length vector returned rows (BAD):", rows)
        except Exception as e:
            print("383-length vector refused:", type(e).__name__, str(e)[:300])
    finally:
        conn.close()


if __name__ == "__main__":
    search() if sys.argv[1:] == ["search"] else main()
