"use client";
// Ask: type a question, get the code sections nearest in meaning, each with its number, page and score,
// and (when a lot is given) that lot's own rules from the section.
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Nav from "./Nav";
import SiteFooter from "./SiteFooter";
import { METRIC_LABEL } from "@/lib/format";
import type { AskAnswer, CitedRule } from "@/lib/ask";

type Meta = { sources: Record<string, { downloaded: string }> };
const EXAMPLES = ["How tall can a building be?", "Can I build a duplex?", "How much lot area does each apartment need?", "What conditions apply to a backyard cottage?"];
const line = (r: CitedRule) => (r.kind === "dimension" ? `${METRIC_LABEL[r.metric ?? ""] ?? r.metric}: ${r.value?.toLocaleString("en-US")} ${r.unit ?? ""}`.trim() : `${r.use}: ${r.status}`);

export default function AskScreen() {
  const lot = useSearchParams().get("lot");
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState<AskAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [meta, setMeta] = useState<Meta | null>(null);
  useEffect(() => {
    fetch("/api/meta").then((r) => (r.ok ? r.json() : null)).then(setMeta).catch(() => null);
  }, []);

  const ask = async (question: string) => {
    setText(question);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/ask?${new URLSearchParams({ q: question, ...(lot ? { lot } : {}) })}`);
      const body = await res.json();
      if (res.ok) setAnswer(body);
      else setError(body.error ?? "The question could not be answered.");
    } catch {
      setError("The question could not be sent. Check that the app is still running.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-ground">
      <header className="flex flex-wrap items-center gap-x-7 gap-y-4 border-b border-line bg-white px-6 py-3.5">
        <div className="font-head text-[22px] font-semibold">By Right</div>
        <Nav current="ask" />
      </header>
      <main className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-[18px] p-6">
        <div className="flex flex-col gap-1.5">
          <div className="text-[12px] uppercase tracking-[0.04em] text-muted">Ask</div>
          <h1 className="m-0 font-head text-[26px] font-semibold leading-[1.2]">Ask in plain words, get the section of the code</h1>
          <p className="m-0 text-[14px] text-muted">
            The question is matched by meaning against the {""}six code sections loaded so far. Nothing is written by a language model: every line below is read from the graph.
            {lot ? "" : " Open this page from a lot to also see that lot's rules."}
          </p>
        </div>
        <form className="flex flex-wrap gap-2.5" onSubmit={(e) => { e.preventDefault(); if (text.trim()) ask(text); }}>
          <label htmlFor="q" className="sr-only">Your question</label>
          <input id="q" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Your question"
            className="box-border h-11 min-w-0 flex-1 rounded-md border border-field bg-white px-3 text-[15px]" />
          <button type="submit" disabled={busy || !text.trim()} className="h-11 cursor-pointer rounded-md border border-ink bg-ink px-5 text-[15px] font-semibold text-white disabled:cursor-default disabled:opacity-50">{busy ? "Asking…" : "Ask"}</button>
        </form>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((e) => <button key={e} type="button" disabled={busy} onClick={() => ask(e)} className="min-h-11 cursor-pointer rounded-md border border-field bg-white px-3 text-left text-[14px]">{e}</button>)}
        </div>
        {error && <div role="alert" className="rounded-md border border-change bg-white px-3 py-2 text-[14px]">{error}</div>}
        <div aria-live="polite" className="flex flex-col gap-3">
          {answer?.lot && <p className="m-0 text-[14px]">For <a href={`/?lot=${answer.lot.taxkey}`}>{answer.lot.address}</a>, zone {answer.lot.district}.</p>}
          {answer?.sections.map((s, i) => (
            <section key={s.name} aria-label={`Section ${s.name}`} className="flex flex-col gap-2 rounded-md border border-line bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="m-0 text-[16px] font-semibold">s. {s.name} · {s.title}</h2>
                <span className="text-[13px] text-muted">{i === 0 ? "Closest match" : `Match ${i + 1}`} · printed p. {s.page} · matched by meaning, score {s.score.toFixed(2)}</span>
              </div>
              <p className="m-0 text-[14px]">{s.body}</p>
              {answer.lot && (s.rules.length > 0
                ? <ul className="m-0 flex list-none flex-col gap-1 border-t border-hair p-0 pt-2 text-[14px]">{s.rules.map((r) => <li key={r.rule}>{line(r)}</li>)}</ul>
                : <p className="m-0 border-t border-hair pt-2 text-[13px] text-muted">No rule for {answer.lot.district} cites this section.</p>)}
            </section>
          ))}
          {answer && (
            <details className="rounded-md border border-line bg-white p-4 text-[13px]">
              <summary className="cursor-pointer font-semibold">The query that ran</summary>
              <pre className="m-0 mt-2 overflow-auto">{answer.cypher}</pre>
            </details>
          )}
          {answer && <p className="m-0 text-[13px] text-muted">A score is how close the question is to the section&apos;s summary, from 0 to 1. The three nearest sections are always shown, so a low score means a weak match, not an answer. Section summaries are short descriptions, not the code&apos;s full text. Area plan recommendations are not loaded.</p>}
        </div>
      </main>
      <SiteFooter scenario="current" mpropDownloaded={meta?.sources.mprop?.downloaded} />
    </div>
  );
}
