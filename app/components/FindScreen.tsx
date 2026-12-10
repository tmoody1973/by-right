"use client";
// Find lots: pick a housing type and filters, see every lot whose zone permits it outright.
import { useEffect, useMemo, useState } from "react";
import MapView, { type Changed, type Points } from "./MapView";
import Nav from "./Nav";
import SiteFooter from "./SiteFooter";
import { ALLOW_COLOR, UNCHANGED_COLOR, sf } from "@/lib/format";
import type { Found } from "@/lib/queries";

type Answer = { types: string[]; result: (Found & { mapLimit: number }) | null };
type Meta = { sources: Record<string, { downloaded: string; read?: string }> };
const count = (n: number) => n.toLocaleString("en-US");
const short = (use: string) => use.replace(/ dwelling( unit)?$/, "");

function exportCsv(found: Found) {
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [["taxkey", "address", "zone", "lot_area_sf", "vacant", "city_owned", "for_sale"],
    ...found.lots.map((l) => [l.taxkey, l.address, l.district, l.area ?? "", l.vacant ? "yes" : "no", l.cityOwned ? "yes" : "no", l.forSale ? "yes" : "no"])];
  const url = URL.createObjectURL(new Blob([lines.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: "by-right-lots.csv" }).click();
  URL.revokeObjectURL(url);
}

export default function FindScreen() {
  const [use, setUse] = useState("Two-family dwelling");
  const [vacant, setVacant] = useState(true);
  const [city, setCity] = useState(true);
  const [sale, setSale] = useState(false);
  const [min, setMin] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [failed, setFailed] = useState(false);
  const [points, setPoints] = useState<Points | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);

  useEffect(() => {
    const load = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    load("/api/points?scenario=current").then(setPoints);
    load("/api/meta").then(setMeta);
  }, []);

  useEffect(() => {
    const q = new URLSearchParams({ use, vacant: vacant ? "1" : "0", city: city ? "1" : "0", sale: sale ? "1" : "0", min });
    const stop = new AbortController();
    // A short wait so typing a size does not ask once per digit.
    const timer = setTimeout(() => {
      fetch(`/api/find?${q}`, { signal: stop.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((got: Answer) => { setAnswer(got); setFailed(false); })
        .catch((e) => { if (e.name !== "AbortError") setFailed(true); });
    }, 250);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [use, vacant, city, sale, min]);

  const found = answer?.result ?? null;
  const matches: Changed = useMemo(() => (found?.points ?? []).map(([taxkey, lon, lat]) => ({ taxkey, lon, lat })), [found]);
  const check = "flex h-11 cursor-pointer items-center gap-2.5 text-[15px]";

  return (
    <div className="flex min-h-screen flex-col bg-ground lg:h-screen">
      <header className="flex flex-wrap items-center gap-x-7 gap-y-4 border-b border-line bg-white px-6 py-3.5">
        <div className="font-head text-[22px] font-semibold">By Right</div>
        <Nav current="find" />
      </header>
      <main className="flex flex-1 flex-wrap lg:min-h-0 lg:flex-nowrap">
        <section aria-label="Map" className="relative min-h-[420px] min-w-0 flex-[999_1_560px] overflow-hidden bg-[#E9ECEA] lg:min-h-0">
          <MapView points={points} selected={null} onPick={(k) => window.open(`/?lot=${k}`, "_self")} changed={matches} changedColor={ALLOW_COLOR} />
          <div className="absolute bottom-4 left-4 flex flex-col gap-2 rounded-lg border border-line bg-white px-3.5 py-3 text-[13px]">
            <div className="font-semibold">Lots</div>
            <div className="flex items-center gap-2"><span aria-hidden="true" className="h-[11px] w-[11px] rounded-full" style={{ background: ALLOW_COLOR }} /><span>Match all filters</span></div>
            <div className="flex items-center gap-2"><span aria-hidden="true" className="h-[11px] w-[11px] rounded-full" style={{ background: UNCHANGED_COLOR }} /><span>Other lots</span></div>
          </div>
        </section>
        <aside aria-label="Filters and results" className="box-border flex min-w-0 flex-[1_1_400px] flex-col gap-[18px] border-l border-line bg-white p-6 lg:max-w-[460px] lg:overflow-y-auto [&>*]:shrink-0">
          <div className="flex flex-col gap-1.5">
            <div className="text-[12px] uppercase tracking-[0.04em] text-muted">Find lots</div>
            <h1 className="m-0 font-head text-[26px] font-semibold leading-[1.2]">Where is this housing type permitted?</h1>
          </div>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="p-0 text-[12px] text-muted">Housing type, permitted without a hearing</legend>
            <div className="flex flex-wrap gap-2 pt-1.5">
              {(answer?.types ?? [use]).map((t) => (
                <button key={t} type="button" aria-pressed={t === use} onClick={() => setUse(t)}
                  className={`h-11 cursor-pointer rounded-md border px-3.5 text-[15px] ${t === use ? "border-ink bg-ink font-semibold text-white" : "border-field bg-white text-ink"}`}>
                  {short(t)}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col">
            <label className={check}><input type="checkbox" className="h-5 w-5" checked={vacant} onChange={(e) => setVacant(e.target.checked)} />Vacant</label>
            <label className={check}><input type="checkbox" className="h-5 w-5" checked={city} onChange={(e) => setCity(e.target.checked)} />City-owned</label>
            <label className={check}><input type="checkbox" className="h-5 w-5" checked={sale} onChange={(e) => setSale(e.target.checked)} />Listed for sale by the City</label>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="min" className="text-[12px] text-muted">Minimum lot size (sf)</label>
            <input id="min" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, "").slice(0, 7))} placeholder="Any"
              className="box-border h-11 w-40 rounded-md border border-field px-3 text-[15px]" />
          </div>
          {found && found.noArea > 0 && <p className="m-0 text-[13px] text-muted">{count(found.noArea)} of these {count(found.total)} lots have no usable lot area in MPROP. Setting a minimum size leaves them out.</p>}
          {found && min !== "" && <p className="m-0 text-[13px] text-muted">Lots with no usable lot area in MPROP are left out while a minimum size is set.</p>}
          <p className="m-0 text-[13px] text-muted">Distance to transit is not offered: no transit stops are loaded.</p>
          {failed && <div role="alert" className="rounded-md border border-change px-3 py-2 text-[14px]">The lots could not be read. Check that the app is still running.</div>}
          {found && (
            <section aria-label="Results" aria-live="polite" className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="m-0 font-head text-[20px] font-semibold">{count(found.total)} {found.total === 1 ? "lot matches" : "lots match"}</h2>
                <button type="button" disabled={found.total === 0} onClick={() => exportCsv(found)}
                  className="h-11 cursor-pointer rounded-md border border-ink bg-white px-4 text-[15px] font-semibold disabled:cursor-default disabled:opacity-50">Export list</button>
              </div>
              {found.total > found.mapLimit && <p className="m-0 text-[13px] text-muted">The map draws the first {count(found.mapLimit)} matches. The count and the zone table cover all of them.</p>}
              {found.zones.length > 0 && (
                <p className="m-0 text-[14px]">By zone: {found.zones.map(([z, n]) => `${z} ${count(n)}`).join(" · ")}</p>
              )}
              <ul className="m-0 flex list-none flex-col p-0">
                {found.lots.map((l) => (
                  <li key={l.taxkey} className="border-b border-hair">
                    <a href={`/?lot=${l.taxkey}`} className="flex flex-col gap-0.5 py-2.5 text-ink no-underline hover:bg-ground">
                      <span className="flex justify-between gap-3 text-[15px]"><span>{l.address}</span><span className="text-muted">{l.district}</span></span>
                      <span className="text-[13px] text-muted">{[l.area !== null ? sf(l.area) : "No usable lot area in MPROP", l.vacant && "Vacant", l.cityOwned && "City-owned", l.forSale && "For sale"].filter(Boolean).join(" · ")}</span>
                    </a>
                  </li>
                ))}
              </ul>
              {found.total > found.lots.length && <p className="m-0 text-[13px] text-muted">Showing the first {found.lots.length} by address. The export holds the same {found.lots.length}.</p>}
              <p className="m-0 text-[13px] text-muted">A match means the zone&apos;s use table marks this housing type permitted. Lot size, setbacks, height, parking and overlay zones are not applied.{meta?.sources.for_sale ? ` For-sale flags are from the City's Home Building Sites page.` : ""}</p>
            </section>
          )}
        </aside>
      </main>
      <SiteFooter scenario="current" mpropDownloaded={meta?.sources.mprop?.downloaded} />
    </div>
  );
}
