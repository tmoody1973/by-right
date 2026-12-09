"""Read the committed vault through Relate (read-only) and write the law as import CSVs,
with an embedding for each section and use. Run: python scripts/export_law.py"""
import csv
from pathlib import Path

import relate

VAULT, OUT = Path("vault"), Path("data/build/law")
VECTOR = "embedding:vector{coordinateType:float,dimensions:384}"
NODES = {  # label: (header cells, property names)
    "District": (["name:ID(District)", "family:string", "body:string"], ["name", "family", "body"]),
    "Scenario": (["name:ID(Scenario)", "body:string"], ["name", "body"]),
    "Use": (["name:ID(Use)", "section:string", "page:int", "body:string", VECTOR], ["name", "section", "page", "body"]),
    "Section": (["name:ID(Section)", "title:string", "page:int", "body:string", VECTOR], ["name", "title", "page", "body"]),
    "Rule": (["name:ID(Rule)", "kind:string", "status:string", "metric:string", "value:int", "unit:string", "page:int",
              "condition_section:string", "body:string"],
             ["name", "kind", "status", "metric", "value", "unit", "page", "condition_section", "body"]),
}
RELS = {"FOR_DISTRICT": "District", "FOR_USE": "Use", "IN_SCENARIO": "Scenario", "CITES": "Section"}


def main() -> dict[str, int]:
    from fastembed import TextEmbedding

    OUT.mkdir(parents=True, exist_ok=True)
    conn = relate.connect(str(VAULT), read_only=True)
    counts: dict[str, int] = {}
    try:
        model = TextEmbedding("BAAI/bge-small-en-v1.5")
        for label, (header, props) in NODES.items():
            returns = ", ".join(f"n.{p} AS {p}" for p in props)
            rows = conn.execute(f"MATCH (n:{label}) RETURN {returns} ORDER BY n.name", {}).fetchall()
            cells = [["" if r[p] is None else r[p] for p in props] for r in rows]
            if VECTOR in header:  # the text embedded is the note's title (if any) and body
                texts = [f"{r.get('title') or r['name']}. {r['body']}" for r in rows]
                for row, vec in zip(cells, model.embed(texts)):
                    row.append(";".join(f"{x:.7f}" for x in vec.tolist()))
            with (OUT / f"{label}.csv").open("w", newline="") as f:
                csv.writer(f).writerows([header] + cells)
            counts[label] = len(rows)
        for rel, target in RELS.items():
            rows = conn.execute(f"MATCH (r:Rule)-[:{rel}]->(t:{target}) RETURN r.name AS a, t.name AS b ORDER BY a, b", {}).fetchall()
            with (OUT / f"{rel}.csv").open("w", newline="") as f:
                csv.writer(f).writerows([[":START_ID(Rule)", f":END_ID({target})"]] + [[r["a"], r["b"]] for r in rows])
            counts[rel] = len(rows)
    finally:
        conn.close()
    return counts


if __name__ == "__main__":
    print(main())
