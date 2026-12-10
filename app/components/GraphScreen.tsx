"use client";
// The Graph screen: what the graph holds, sample questions, a read-only query box, and the answer
// drawn as records and links or listed as a table. It reads the same store as the Lot screen.
import { useCallback, useEffect, useState } from "react";
import Nav from "./Nav";
import ResultGraph, { KIND_COLOR, caption, kindOf } from "./ResultGraph";
import SiteFooter from "./SiteFooter";
import type { Answer, GNode } from "@/lib/cypher";
import { SAMPLES } from "@/lib/samples";

type Schema = { nodes: { label: string; n: number }[]; links: { type: string; n: number }[] };
type Meta = { sources: Record<string, { downloaded: string }> };
type Good = Extract<Answer, { ok: true }>;
const count = (n: number) => n.toLocaleString("en-US");

function Cell({ value, nodes, onPick }: { value: unknown; nodes: Map<string, GNode>; onPick: (id: string) => void }) {
  if (value === null || value === undefined) return <span className="italic text-muted">null</span>;
  if (Array.isArray(value)) return <>{value.map((v, i) => <span key={i}>{i > 0 && " "}<Cell value={v} nodes={nodes} onPick={onPick} /></span>)}</>;
  if (typeof value === "object") {
    const v = value as { node?: string; link?: string };
    const n = v.node ? nodes.get(v.node) : undefined;
    if (n) return <button type="button" onClick={() => onPick(n.id)} className="cursor-pointer rounded border-0 bg-hair px-1.5 py-0.5 text-left text-[13px]">({kindOf(n)}) {caption(n)}</button>;
    if (v.link) return <span className="text-muted">link</span>;
    return <span className="font-mono text-[12px]">{JSON.stringify(value)}</span>;
  }
  return <>{typeof value === "number" ? count(value) : String(value)}</>;
}

export default function GraphScreen() {
  const [schema, setSchema] = useState<Schema | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [text, setText] = useState(SAMPLES[0].cypher);
  const [answer, setAnswer] = useState<Good | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"graph" | "table">("graph");
  const [picked, setPicked] = useState<string | null>(null);

  const run = useCallback(async (cypher: string, view?: "graph" | "table", showInBox = false) => {
    setBusy(true);
    try {
      const res = await fetch("/api/cypher", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ cypher }) });
      const got = (await res.json()) as Answer;
      if (showInBox) setText(cypher);
      setPicked(null);
      if (got.ok) {
        setAnswer(got);
        setError(null);
        setTab(view ?? (got.links.length > 0 ? "graph" : "table"));
      } else {
        setAnswer(null);
        setError(got.error);
      }
    } catch {
      setAnswer(null);
      setError("The question could not be sent. Check that the app is still running.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const load = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    load("/api/meta").then(setMeta);
    // A recipe can link here with its question in the address bar.
    const fromUrl = new URLSearchParams(window.location.search).get("q");
    load("/api/schema").then((found) => {
      setSchema(found);
      run(fromUrl ?? SAMPLES[0].cypher, fromUrl ? undefined : SAMPLES[0].view, fromUrl !== null);
    });
  }, [run]);

  const nodes = new Map((answer?.nodes ?? []).map((n) => [n.id, n]));
  const chosen = picked ? nodes.get(picked) : undefined;
  const chip = "rounded-full px-2.5 py-1 text-[13px]";
  const tabClass = (on: boolean) => `h-10 cursor-pointer border-0 border-b-2 bg-transparent px-3 text-[15px] ${on ? "border-ink font-semibold" : "border-transparent text-muted"}`;

  return (
    <div className="flex min-h-screen flex-col bg-ground">
      <header className="flex flex-wrap items-center gap-x-7 gap-y-4 border-b border-line bg-white px-6 py-3.5">
        <div className="font-head text-[22px] font-semibold">By Right</div>
        <Nav current="graph" />
      </header>
      <main className="flex flex-1 flex-wrap items-start gap-6 p-6">
        <aside aria-label="What the graph holds" className="flex flex-[1_1_280px] flex-col gap-5 lg:max-w-[340px]">
          <div className="flex flex-col gap-2">
            <h1 className="m-0 font-head text-[24px] font-semibold leading-[1.2]">The graph behind the answers</h1>
            <p className="m-0 text-[14px] text-muted">Every answer on the Lot screen is a walk through this graph, held in Relate. Pick a question or write your own. This screen only reads.</p>
          </div>
          <section aria-label="Kinds of record" className="flex flex-col gap-2">
            <h2 className="m-0 text-[15px] font-semibold">Records{schema ? ` (${count(schema.nodes.reduce((a, b) => a + b.n, 0))})` : ""}</h2>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {(schema?.nodes ?? []).map((k) => (
                <li key={k.label} className={`${chip} flex items-center gap-1.5 border border-line bg-white`}>
                  <span aria-hidden="true" className="h-[9px] w-[9px] rounded-full" style={{ background: KIND_COLOR[k.label] ?? "#A9B1B9" }} />{k.label} {count(k.n)}
                </li>
              ))}
            </ul>
          </section>
          <section aria-label="Kinds of link" className="flex flex-col gap-2">
            <h2 className="m-0 text-[15px] font-semibold">Links{schema ? ` (${count(schema.links.reduce((a, b) => a + b.n, 0))})` : ""}</h2>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {(schema?.links ?? []).map((k) => <li key={k.type} className="rounded bg-hair px-2 py-1 font-mono text-[12px]">{k.type} {count(k.n)}</li>)}
            </ul>
          </section>
          <section aria-label="Sample questions" className="flex flex-col gap-2">
            <h2 className="m-0 text-[15px] font-semibold">Sample questions</h2>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {SAMPLES.map((s) => (
                <li key={s.title}>
                  <button type="button" title={s.note} onClick={() => { setText(s.cypher); run(s.cypher, s.view); }}
                    className="w-full cursor-pointer rounded-md border border-line bg-white px-3 py-2 text-left text-[14px] hover:border-ink">
                    {s.title}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </aside>
        <section aria-label="Question and answer" className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); run(text); }}>
            <label htmlFor="cy" className="text-[12px] text-muted">Question, in Cypher (read-only; at most 200 rows; stopped after 5 seconds)</label>
            <textarea id="cy" value={text} onChange={(e) => setText(e.target.value)} rows={6} spellCheck={false}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run(text); } }}
              className="box-border w-full resize-y rounded-md border border-field bg-white p-3 font-mono text-[13px] leading-[1.5]" />
            <div className="flex items-center gap-3">
              <button type="submit" disabled={busy} className="h-11 cursor-pointer rounded-md border border-ink bg-ink px-5 text-[15px] font-semibold text-white disabled:opacity-60">{busy ? "Running…" : "Run"}</button>
              <span className="text-[13px] text-muted">or press Ctrl or ⌘ and Enter</span>
            </div>
          </form>
          {error && <div role="alert" className="whitespace-pre-wrap rounded-md border border-change bg-white px-3 py-2 font-mono text-[13px]">{error}</div>}
          {answer && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line">
                <div role="tablist" aria-label="Answer view" className="flex">
                  <button type="button" role="tab" aria-selected={tab === "graph"} className={tabClass(tab === "graph")} onClick={() => setTab("graph")}>Graph</button>
                  <button type="button" role="tab" aria-selected={tab === "table"} className={tabClass(tab === "table")} onClick={() => setTab("table")}>Table</button>
                </div>
                <div className="pb-2 text-[13px] text-muted" aria-live="polite">
                  {count(answer.rows.length)} {answer.rows.length === 1 ? "row" : "rows"}{answer.capped ? " (the limit; there may be more)" : ""} · {answer.nodes.length} records · {answer.links.length} links · {answer.ms} ms in Relate
                </div>
              </div>
              <div className="flex flex-wrap items-start gap-4">
                <div className="min-w-0 flex-[999_1_420px]">
                  {tab === "graph" ? (
                    answer.nodes.length === 0
                      ? <p className="m-0 text-[14px] text-muted">This answer is values only, so there is nothing to draw. Return whole records and links (for example RETURN p, a, d) to see a graph, or open the Table.</p>
                      : <ResultGraph nodes={answer.nodes} links={answer.links} picked={picked} onPick={setPicked} />
                  ) : (
                    <div className="overflow-auto rounded-md border border-line bg-white">
                      <table className="w-full border-collapse text-left text-[14px]">
                        <thead><tr>{answer.columns.map((c) => <th key={c} scope="col" className="border-b border-line px-3 py-2 font-mono text-[12px] font-semibold">{c}</th>)}</tr></thead>
                        <tbody>
                          {answer.rows.map((r, i) => (
                            <tr key={i} className="border-b border-hair">{r.map((v, j) => <td key={j} className="px-3 py-1.5 align-top"><Cell value={v} nodes={nodes} onPick={setPicked} /></td>)}</tr>
                          ))}
                        </tbody>
                      </table>
                      {answer.rows.length === 0 && <p className="m-0 px-3 py-2 text-[14px] text-muted">No rows.</p>}
                    </div>
                  )}
                </div>
                {chosen && (
                  <aside aria-label="Selected record" className="flex flex-[1_1_260px] flex-col gap-2 rounded-md border border-line bg-white p-4 lg:max-w-[340px]">
                    <div className="text-[12px] uppercase tracking-[0.04em] text-muted">{chosen.labels.join(", ")}</div>
                    <div className="font-head text-[18px] font-semibold">{caption(chosen)}</div>
                    <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
                      {Object.entries(chosen.properties).map(([k, v]) => (
                        <div key={k} className="contents">
                          <dt className="font-mono text-[12px] text-muted">{k}</dt>
                          <dd className="m-0 break-words">{v !== null && typeof v === "object" ? JSON.stringify(v) : String(v)}</dd>
                        </div>
                      ))}
                    </dl>
                  </aside>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
      <SiteFooter scenario="current" mpropDownloaded={meta?.sources.mprop?.downloaded} />
    </div>
  );
}
