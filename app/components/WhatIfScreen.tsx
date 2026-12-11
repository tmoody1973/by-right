"use client";
// The What-if screen: what the draft (the rule notes as last saved) changes compared with current law.
// It asks again every two seconds, so a saved edit shows up without a reload.
import { useEffect, useMemo, useState } from "react";
import MapView, { type Changed, type Points } from "./MapView";
import Nav from "./Nav";
import SiteFooter from "./SiteFooter";
import { CHANGED_COLOR, METRIC_LABEL, UNCHANGED_COLOR } from "@/lib/format";
import type { ChangedRule, Diff } from "@/lib/queries";

type Answer = Diff & { scenario: string; examples: { name: string; label: string }[]; watcher: { ok: boolean; message: string; at: string } | null; canReset: boolean };
type Meta = { sources: Record<string, { downloaded: string }> };
const POLL_MS = 2000;
const count = (n: number) => n.toLocaleString("en-US");
const what = (c: ChangedRule) => (c.kind === "dimension" ? (METRIC_LABEL[c.metric ?? ""] ?? c.metric ?? "") : (c.use ?? ""));
const shown = (c: ChangedRule, v: string) => (c.kind === "dimension" ? `${count(Number(v))} ${c.unit ?? ""}`.trim() : v);
const field = (c: ChangedRule) => (c.kind === "dimension" ? "value" : "status");

function exportCsv(diff: Diff) {
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [["taxkey", "address", "zone", "units_before", "units_after"], ...diff.lots.map((l) => [l.taxkey, l.address, l.district, l.before, l.after])];
  const url = URL.createObjectURL(new Blob([lines.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: "by-right-draft-affected-lots.csv" }).click();
  URL.revokeObjectURL(url);
}

export default function WhatIfScreen() {
  const [raw, setRaw] = useState("");
  const [failed, setFailed] = useState(false);
  const [points, setPoints] = useState<Points | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null); // a saved example, or null for the draft

  useEffect(() => {
    const load = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    load("/api/points?scenario=current").then(setPoints);
    load("/api/meta").then(setMeta);
    let stop = false;
    const ask = async () => {
      try {
        const res = await fetch(pick ? `/api/diff?scenario=${encodeURIComponent(pick)}` : "/api/diff");
        const text = await res.text();
        if (stop) return;
        setFailed(!res.ok);
        if (res.ok) setRaw((was) => (was === text ? was : text));
      } catch {
        if (!stop) setFailed(true);
      }
    };
    ask();
    const timer = setInterval(ask, POLL_MS);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [pick]);
  // Parsed only when the text changes, so the map is not redrawn every two seconds.
  const answer = useMemo(() => (raw ? (JSON.parse(raw) as Answer) : null), [raw]);

  const changed: Changed = useMemo(() => (answer?.lots ?? []).map((l) => ({ taxkey: l.taxkey, lon: l.lon, lat: l.lat })), [answer]);
  const byZone = useMemo(() => {
    const zones = new Map<string, number>();
    for (const l of answer?.lots ?? []) zones.set(l.district, (zones.get(l.district) ?? 0) + 1);
    return [...zones].sort((a, b) => b[1] - a[1]);
  }, [answer]);

  const reset = async () => {
    setNote(null);
    const res = await fetch("/api/draft/reset", { method: "POST" }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setNote(res?.ok ? `${body.restored} ${body.restored === 1 ? "note" : "notes"} put back to current law. The draft updates in a few seconds.` : (body?.error ?? "The draft could not be reset."));
  };

  const lots = answer?.lots.length ?? 0;
  const edits = answer?.changed.length ?? 0;
  const statusOnly = lots === 0 && edits > 0 && (answer?.changed.every((c) => c.kind === "use") ?? false);
  const examples = answer?.examples ?? [];
  const button = "h-11 cursor-pointer rounded-md border border-ink px-4 text-[15px] font-semibold disabled:cursor-default disabled:opacity-50";

  return (
    <div className="flex min-h-screen flex-col bg-ground lg:h-screen">
      <header className="flex flex-wrap items-center gap-x-7 gap-y-4 border-b border-line bg-white px-6 py-3.5">
        <div className="font-head text-[22px] font-semibold">By Right</div>
        <Nav current="whatif" />
      </header>
      <main className="flex flex-1 flex-wrap lg:min-h-0 lg:flex-nowrap">
        <section aria-label="Map" className="relative min-h-[420px] min-w-0 flex-[999_1_560px] overflow-hidden bg-[#E9ECEA] lg:min-h-0">
          <MapView points={points} selected={null} onPick={(k) => window.open(`/?lot=${k}`, "_self")} changed={changed} />
          <div className="absolute bottom-4 left-4 flex flex-col gap-2 rounded-lg border border-line bg-white px-3.5 py-3 text-[13px]">
            <div className="font-semibold">Effect of the edit</div>
            <div className="flex items-center gap-2"><span aria-hidden="true" className="h-[11px] w-[11px] rounded-full" style={{ background: CHANGED_COLOR }} /><span>Unit arithmetic changes</span></div>
            <div className="flex items-center gap-2"><span aria-hidden="true" className="h-[11px] w-[11px] rounded-full" style={{ background: UNCHANGED_COLOR }} /><span>No change</span></div>
          </div>
        </section>
        <aside aria-label="What the draft changes" aria-live="polite" className="box-border flex min-w-0 flex-[1_1_400px] flex-col gap-[18px] border-l border-line bg-white p-6 lg:max-w-[460px] lg:overflow-y-auto [&>*]:shrink-0">
          <div className="flex flex-col gap-1.5">
            <div className="text-[12px] uppercase tracking-[0.04em] text-muted">What-if</div>
            <h1 className="m-0 font-head text-[26px] font-semibold leading-[1.2]">
              {!answer ? "Reading the draft…" : !answer.hasDraft ? "No draft is running" : edits === 0 ? "No edits yet" : statusOnly ? `${edits === 1 ? "One edit" : `${edits} edits`}, to what is permitted` : `${edits === 1 ? "One edit" : `${edits} edits`}, ${count(lots)} ${lots === 1 ? "lot changes" : "lots change"}`}
            </h1>
            <p className="m-0 text-[14px] text-muted">The draft is a working copy of the rule notes on this computer. An edit here is an illustration typed by the person at the keyboard, not a proposal by the City.</p>
          </div>
          {examples.length > 1 && (
            <fieldset className="m-0 flex flex-col gap-1.5 rounded-md border border-line p-3">
              <legend className="px-1 text-[12px] uppercase tracking-[0.04em] text-muted">Saved examples</legend>
              {examples.map((e) => (
                <label key={e.name} className="flex cursor-pointer items-center gap-2 text-[14px]">
                  <input type="radio" name="example" checked={e.name === (pick ?? answer?.scenario)} onChange={() => setPick(e.name)} />
                  <span>{e.label}</span>
                </label>
              ))}
            </fieldset>
          )}
          {failed && <div role="alert" className="rounded-md border border-change px-3 py-2 text-[14px]">The draft could not be read. Check that the app is still running.</div>}
          {answer?.watcher && !answer.watcher.ok && <div role="alert" className="rounded-md border border-change px-3 py-2 text-[14px]">{answer.watcher.message} The map shows the last draft that was accepted.</div>}
          {answer && !answer.hasDraft && (
            <div className="flex flex-col gap-2 text-[14px]">
              <p className="m-0">This copy of the app is reading the committed store, which holds current law only. To try an edit, run these in two terminals from the <code>app</code> folder, then reload:</p>
              <pre className="m-0 overflow-auto rounded-md bg-hair p-3 text-[13px]">npm run whatif{"\n"}npm run build && npm run start:whatif</pre>
            </div>
          )}
          {answer?.hasDraft && edits === 0 && (
            <p className="m-0 text-[14px]">Open a note under <code>vault/Rule/</code>, change its <code>value</code> or <code>status</code> line and save. For example, <code>vault/Rule/RM4-min-lot-area-per-unit-sf.md</code>.</p>
          )}
          {answer?.changed.map((c) => (
            <section key={c.rule} aria-label={`Changed rule ${c.rule}`} className="flex flex-col gap-2 rounded-md border border-line p-4">
              <div className="text-[12px] uppercase tracking-[0.04em] text-muted">Changed rule</div>
              <div className="text-[15px] font-semibold">{c.district} · {what(c)}</div>
              <div className="flex items-baseline gap-3 font-head text-[22px] font-semibold">
                <span>{shown(c, c.before)}</span><span aria-label="becomes" className="text-muted">→</span><span className="text-change">{shown(c, c.after)}</span>
              </div>
              <div className="font-mono text-[12px] text-muted">vault/Rule/{c.rule}.md</div>
              <pre className="m-0 overflow-auto rounded-md bg-hair p-2.5 text-[13px]">- {field(c)}: {c.before}{"\n"}+ {field(c)}: {c.after}</pre>
              <div className="text-[13px] text-muted">1 line changed · Source of the current value: {c.sections.map((s) => `s. ${s}`).join(", ")}, printed p. {c.page}</div>
              {c.kind === "use" && <div className="text-[13px] text-muted">{count(c.lotsInZone)} lots are in {c.district}. Unit counts are not compared for a change of status.</div>}
            </section>
          ))}
          {lots > 0 && answer && (
            <section aria-label="Lots affected" className="flex flex-col gap-2">
              <h2 className="m-0 text-[15px] font-semibold">Lots affected, by zone</h2>
              <table className="w-full border-collapse text-[14px]">
                <tbody>{byZone.map(([zone, n]) => <tr key={zone} className="border-b border-hair"><th scope="row" className="py-1.5 text-left font-normal">{zone}</th><td className="py-1.5 text-right">{count(n)}</td></tr>)}</tbody>
              </table>
              <p className="m-0 text-[14px]">Units by lot-area arithmetic on these lots: {count(answer.unitsBefore)} → {count(answer.unitsAfter)}.</p>
              <p className="m-0 text-[13px] text-muted">Lot area divided by the per-unit rule, rounded down, where multi-family is a permitted use and MPROP&apos;s lot area is reliable. Setbacks, height, parking and overlay zones are not modeled. Neighborhood boundaries are not loaded, so lots are grouped by zone.</p>
            </section>
          )}
          {answer?.hasDraft && !answer.canReset && (
            <p className="m-0 rounded-md border border-line px-3 py-2 text-[14px]">These are saved examples, each one edit to a rule note, kept with this public copy so the effect can be seen. They cannot be changed here. To try your own edit, run the app on your own computer; the README has the two commands.</p>
          )}
          {answer?.hasDraft && (
            <div className="flex flex-wrap gap-2.5">
              <button type="button" className={`${button} bg-white text-ink`} disabled={edits === 0 || !answer.canReset} onClick={reset}>Reset draft</button>
              <button type="button" className={`${button} bg-ink text-white`} disabled={lots === 0} onClick={() => exportCsv(answer)}>Export affected lots</button>
            </div>
          )}
          {note && <div role="status" className="text-[14px] text-muted">{note}</div>}
        </aside>
      </main>
      <SiteFooter scenario={`${answer?.scenario ?? "draft"}, compared with current law`} mpropDownloaded={meta?.sources.mprop?.downloaded} />
    </div>
  );
}
