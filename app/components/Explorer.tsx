"use client";
// The whole screen: header (search, scenario), map, details panel, footer. Follows Main.dc.html.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LotPanel from "./LotPanel";
import MapView, { type Points } from "./MapView";
import { CLASS_COLOR, CLASS_LABEL, NOT_LOADED_COLOR, longDate, scenarioLabel } from "@/lib/format";
import type { LotHit, RulePath } from "@/lib/queries";

type Meta = { scenarios: string[]; sources: Record<string, { downloaded: string; through?: string }> };

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T | null> {
  const res = await fetch(url, { signal });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "The zoning data could not be read.");
  return res.json();
}

export default function Explorer() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [scenario, setScenario] = useState("current");
  const [points, setPoints] = useState<Points | null>(null);
  const [taxkey, setTaxkey] = useState<string | null>(null);
  const [path, setPath] = useState<RulePath | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<LotHit[] | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const clickMs = useRef<number | null>(null);

  const select = useCallback((k: string) => {
    setTaxkey(k);
    setListOpen(false);
    window.history.replaceState(null, "", `?lot=${k}`);
  }, []);

  // A lot picked on the map did not come from the search box, so the box is cleared.
  const pickOnMap = useCallback((k: string) => {
    setQ("");
    select(k);
  }, [select]);

  useEffect(() => {
    getJson<Meta>("/api/meta")
      .then((m) => {
        setMeta(m);
        // A shared link carries the lot in the address bar.
        const fromUrl = new URLSearchParams(window.location.search).get("lot");
        if (fromUrl) setTaxkey(fromUrl);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    getJson<Points>(`/api/points?scenario=${scenario}`).then(setPoints).catch((e: Error) => setError(e.message));
  }, [scenario]);

  useEffect(() => {
    if (!taxkey) return;
    const stop = new AbortController();
    const started = performance.now();
    getJson<RulePath>(`/api/lot?taxkey=${encodeURIComponent(taxkey)}&scenario=${scenario}`, stop.signal)
      .then((p) => {
        clickMs.current = Math.round(performance.now() - started);
        document.documentElement.dataset.lotMs = String(clickMs.current);
        setPath(p);
        setNotFound(p === null);
        setError(null);
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return;
        setPath(null); // never leave another lot's answer under this lot's address
        setError(e.message);
      });
    return () => stop.abort();
  }, [taxkey, scenario]);

  useEffect(() => {
    if (q.trim().length < 3) return;
    const stop = new AbortController();
    const wait = setTimeout(() => {
      getJson<LotHit[]>(`/api/search?q=${encodeURIComponent(q)}`, stop.signal).then((h) => setHits(h ?? [])).catch((e: Error) => e.name !== "AbortError" && setError(e.message));
    }, 200);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [q]);

  const shown = listOpen && q.trim().length >= 3 ? hits : null;
  // Kept stable between renders: the map flies to the lot only when the lot itself changes, not on every keystroke.
  const selected = useMemo(
    () => (path ? { taxkey: path.lot.taxkey, lon: path.lot.lon, lat: path.lot.lat, label: `${path.lot.address} · ${path.district.name}` } : null),
    [path],
  );
  const nav = "inline-flex h-11 items-center rounded-md px-4 text-[15px] no-underline";

  return (
    <div className="flex min-h-screen flex-col bg-ground lg:h-screen">
      <header className="flex flex-wrap items-center gap-x-7 gap-y-4 border-b border-line bg-white px-6 py-3.5">
        <div className="font-head text-[22px] font-semibold">By Right</div>
        <nav aria-label="Views" className="flex gap-1.5">
          <Link href="/" aria-current="page" className={`${nav} bg-ink font-semibold text-white hover:text-white`}>Lot</Link>
        </nav>
        <form className="relative flex flex-[1_1_260px] flex-col gap-1" onSubmit={(e) => { e.preventDefault(); if (shown?.[0]) select(shown[0].taxkey); }}>
          <label htmlFor="q" className="text-[12px] text-muted">Address or tax key</label>
          <input id="q" type="text" autoComplete="off" placeholder="Search an address" value={q} onChange={(e) => { setQ(e.target.value); setHits(null); setListOpen(true); }}
            className="box-border h-11 w-full rounded-md border border-field px-3 text-[15px]" />
          {shown && (
            <ul aria-label="Matching lots" className="absolute left-0 right-0 top-full z-10 m-0 mt-1 list-none rounded-md border border-line bg-white p-1 shadow-sm">
              {shown.length === 0 && <li className="px-3 py-2 text-[14px] text-muted">No lot starts with that. Try the house number and street, such as 2515 W Michigan.</li>}
              {shown.map((h) => (
                <li key={h.taxkey}>
                  <button type="button" onClick={() => { setQ(h.address); select(h.taxkey); }} className="flex w-full cursor-pointer justify-between gap-3 rounded px-3 py-2 text-left text-[14px] hover:bg-hair">
                    <span>{h.address}</span><span className="text-muted">{h.district} · {h.taxkey}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </form>
        <div className="flex flex-col gap-1">
          <label htmlFor="sc" className="text-[12px] text-muted">Scenario</label>
          <select id="sc" value={scenario} onChange={(e) => setScenario(e.target.value)} className="h-11 rounded-md border border-field bg-white px-2.5 text-[15px]">
            {(meta?.scenarios ?? ["current"]).map((s) => <option key={s} value={s}>{scenarioLabel(s)}</option>)}
          </select>
        </div>
      </header>
      <main className="flex flex-1 flex-wrap lg:min-h-0 lg:flex-nowrap">
        <section aria-label="Map" className="relative min-h-[420px] min-w-0 flex-[999_1_560px] overflow-hidden bg-[#E9ECEA] lg:min-h-0">
          <MapView points={points} selected={selected} onPick={pickOnMap} />
          <div className="absolute bottom-4 left-4 flex flex-col gap-2 rounded-lg border border-line bg-white px-3.5 py-3 text-[13px]">
            <div className="font-semibold">Most housing the zone permits outright</div>
            {([1, 2, 3] as const).map((c) => (
              <div key={c} className="flex items-center gap-2">
                <span aria-hidden="true" className="h-[11px] w-[11px] rounded-full" style={{ background: CLASS_COLOR[c] }} />
                <span>{CLASS_LABEL[c]}</span>
              </div>
            ))}
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="h-[11px] w-[11px] rounded-full" style={{ background: NOT_LOADED_COLOR }} />
              <span>Zone rules not loaded</span>
            </div>
            <div className="text-muted">{points ? `${points.rows.length.toLocaleString("en-US")} lots` : "Loading lots…"}</div>
          </div>
        </section>
        <aside aria-label="Details" className="box-border flex min-w-0 flex-[1_1_400px] flex-col gap-[18px] border-l border-line bg-white p-6 lg:max-w-[460px] lg:overflow-y-auto [&>*]:shrink-0">
          {error && <div role="alert" className="rounded-md border border-change px-3 py-2 text-[14px]">{error}</div>}
          {path ? (
            <LotPanel path={path} permitsThrough={meta?.sources.permits?.through} forSaleRead={meta?.sources.for_sale?.downloaded} onPick={pickOnMap} />
          ) : notFound ? (
            <div className="text-[14px]">No lot has tax key {taxkey} in the MPROP file this explainer uses.</div>
          ) : (
            <div className="flex flex-col gap-2">
              <h1 className="m-0 font-head text-[24px] font-semibold leading-[1.2]">Pick a lot</h1>
              <p className="m-0 text-[14px] text-muted">Click a dot on the map or search an address. You will see the lot, its zoning district, each rule that applies and the section of the code that says so.</p>
            </div>
          )}
        </aside>
      </main>
      <footer className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line bg-white px-6 py-2.5 text-[13px] text-muted">
        <span>Scenario: {scenarioLabel(scenario).toLowerCase()}</span>
        <span>Parcel data: MPROP, {meta?.sources.mprop ? `downloaded ${longDate(meta.sources.mprop.downloaded)}` : "date loading"}</span>
        <span>An explainer, not an official zoning determination.</span>
        <a href="https://city.milwaukee.gov/zoningcode">City zoning code</a>
      </footer>
    </div>
  );
}
