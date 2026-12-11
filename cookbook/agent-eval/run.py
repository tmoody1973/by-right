"""Ask an agent the same zoning questions with and without the graph, and grade against the store.

Usage (from the repository root):  python cookbook/agent-eval/run.py
Needs the `relate` and `claude` commands. Writes cookbook/agent-eval/results.md.
The expected answers are computed from store/ at run time, never typed in.
"""
import json, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MODEL = "sonnet"
TAIL = " Finish with one line that starts 'ANSWER:' and holds only the answer."

# (question, Cypher that returns the expected value(s) in one row)
QUESTIONS = [
    ("Which zoning district is Milwaukee tax key 3480615000 in?",
     "MATCH (p:Parcel {taxkey:'3480615000'})-[:IN_DISTRICT]->(d:District) RETURN d.name"),
    ("In Milwaukee's RM7 zoning district, what is the minimum lot area per dwelling unit in square feet, and which code section sets it?",
     "MATCH (r:Rule {metric:'min_lot_area_per_unit_sf'})-[:FOR_DISTRICT]->(:District {name:'RM7'}), (r)-[:CITES]->(s:Section) RETURN r.value, s.name"),
    ("How many vacant, city-owned lots in Milwaukee are in zoning districts where a two-family dwelling is a permitted use (status exactly 'permitted')?",
     "MATCH (:Use {name:'Two-family dwelling'})<-[:FOR_USE]-(r:Rule {kind:'use', status:'permitted'})-[:FOR_DISTRICT]->(:District)<-[:IN_DISTRICT]-(p:Parcel {vacant:true, city_owned:true}) RETURN count(p)"),
    ("How many Milwaukee zoning districts set a minimum lot area per dwelling unit below 1,000 square feet?",
     "MATCH (r:Rule {metric:'min_lot_area_per_unit_sf'}) WHERE r.value < 1000 RETURN count(r)"),
    ("How many lots in Milwaukee are zoned LB2?",
     "MATCH (p:Parcel)-[:IN_DISTRICT]->(:District {name:'LB2'}) RETURN count(p)"),
    ("In Milwaukee's RT4 district, is a multi-family dwelling permitted, limited, special or prohibited?",
     "MATCH (r:Rule {kind:'use'})-[:FOR_DISTRICT]->(:District {name:'RT4'}), (r)-[:FOR_USE]->(:Use {name:'Multi-family dwelling'}) RETURN r.status"),
    ("On what printed page of the Milwaukee zoning code is the minimum lot area per dwelling unit for district RM4?",
     "MATCH (r:Rule {metric:'min_lot_area_per_unit_sf'})-[:FOR_DISTRICT]->(:District {name:'RM4'}) RETURN r.page"),
    ("How many Milwaukee lots are both vacant and city-owned?",
     "MATCH (p:Parcel {vacant:true, city_owned:true}) RETURN count(p)"),
]


def expected(cypher: str) -> list[str]:
    out = subprocess.run(["relate", "--database", str(ROOT / "store"), "--read-only", "--markdown", cypher],
                         capture_output=True, text=True, check=True).stdout
    row = [l for l in out.splitlines() if l.startswith("|")][2]
    return [c.strip().strip('"') for c in row.strip("|").split("|")]


def ask(question: str, with_graph: bool, empty: str) -> str:
    # Both arms: built-in tools off, the user's own settings, hooks and memory not loaded, started in an
    # empty folder. The only difference is whether the read-only graph server is attached.
    servers = {"by-right": {"command": "relate", "args": ["serve", "--mcp", "stdio", "--database", str(ROOT / "store"), "--read-only"]}}
    cmd = ["claude", "-p", question + TAIL, "--model", MODEL, "--tools", "", "--setting-sources", "local",
           "--strict-mcp-config", "--mcp-config", json.dumps({"mcpServers": servers if with_graph else {}})]
    if with_graph:
        cmd += ["--allowedTools", "mcp__by-right__read_cypher", "mcp__by-right__get_schema"]
    try:
        out = subprocess.run(cmd, cwd=empty, capture_output=True, text=True, timeout=300).stdout
    except subprocess.TimeoutExpired:
        return "(timed out)"
    found = re.findall(r"ANSWER:\s*(.+)", out)
    return found[-1].strip() if found else "(no ANSWER line) " + out.strip()[-160:].replace("\n", " ")


def right(answer: str, want: list[str]) -> bool:
    flat = answer.replace(",", "").lower()
    return all(re.search(rf"(?<![\w.]){re.escape(w.lower())}(?![\w])", flat) for w in want)


def main() -> None:
    wants = [expected(c) for _, c in QUESTIONS]
    with tempfile.TemporaryDirectory() as empty, ThreadPoolExecutor(4) as pool:
        jobs = [(i, g, pool.submit(ask, q, g, empty)) for i, (q, _) in enumerate(QUESTIONS) for g in (True, False)]
        got = {(i, g): f.result() for i, g, f in jobs}
    score = {g: sum(right(got[i, g], wants[i]) for i in range(len(QUESTIONS))) for g in (True, False)}
    lines = ["# Agent test: with the graph and without it", "",
             f"Model: Claude ({MODEL}), through Claude Code. Expected answers are computed from `store/` when the test runs.",
             "Both runs start in an empty folder with built-in tools, personal settings and memory switched off. The only difference is whether the read-only graph server is attached.", "",
             f"**With the graph: {score[True]} of {len(QUESTIONS)} right. Without: {score[False]} of {len(QUESTIONS)}.**", "",
             "| # | Question | Expected | With the graph | Without |", "| --- | --- | --- | --- | --- |"]
    for i, (q, _) in enumerate(QUESTIONS):
        cell = lambda g: ("✅ " if right(got[i, g], wants[i]) else "❌ ") + got[i, g].replace("|", "/")[:150]
        lines.append(f"| {i + 1} | {q} | {', '.join(wants[i])} | {cell(True)} | {cell(False)} |")
    (ROOT / "cookbook/agent-eval/results.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))
    json.dump({"with": score[True], "without": score[False], "of": len(QUESTIONS)}, sys.stderr)


if __name__ == "__main__":
    main()
