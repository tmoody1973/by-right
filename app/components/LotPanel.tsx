"use client";
// The details panel: lot, zone, the rules that apply and where the code says so. Follows Main.dc.html.
import { useState, type ReactNode } from "react";
import GraphPeek from "./GraphPeek";
import { METRIC_LABEL, dollars, longDate, scenarioLabel, sf, taxkeyDashed } from "@/lib/format";
import type { RulePath } from "@/lib/queries";

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className="flex h-[26px] w-[26px] flex-none items-center justify-center rounded-full bg-ink text-[13px] font-semibold text-white">{n}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="text-[15px] font-semibold">{title}</div>
        {children}
      </div>
    </li>
  );
}

// The page is where the checked sheet found this row; the sections it cites start on their own pages (step 4).
const cite = (sections: string[], page: number) => `Printed p. ${page} · cites s. ${sections.join(", s. ")}`;

export default function LotPanel({ path, permitsThrough, forSaleRead, onPick }: { path: RulePath; permitsThrough?: string; forSaleRead?: string; onPick: (taxkey: string) => void }) {
  const [graph, setGraph] = useState(false);
  const { lot, district } = path;
  const flags = [lot.vacant && "Vacant", lot.cityOwned && "City-owned", lot.condo && "Condominium unit"].filter(Boolean);
  return (
    <>
      <div className="flex flex-col gap-1">
        <div className="text-[12px] uppercase tracking-[0.04em] text-muted">Selected lot</div>
        <h1 className="m-0 font-head text-[24px] font-semibold leading-[1.2]">{lot.address}</h1>
        <div className="text-[14px] text-muted">{[`Tax key ${taxkeyDashed(lot.taxkey)}`, ...flags].join(" · ")}</div>
        {lot.forSale && (
          <div className="text-[14px]">
            On the city&rsquo;s <a href="https://city.milwaukee.gov/dcd/city-real-estate/homebuildingsites">Home Building Sites</a> list as &ldquo;{lot.forSale.listed}&rdquo;
            {lot.forSale.pending ? ", marked pending" : ""}
            <span className="text-muted">{forSaleRead ? ` · page read ${longDate(forSaleRead)}` : ""}. The list changes; check the city page.</span>
          </div>
        )}
      </div>
      {path.samePoint.total > 0 && (
        <details className="text-[14px]">
          <summary className="cursor-pointer">
            {path.samePoint.total.toLocaleString("en-US")} other {path.samePoint.total === 1 ? "lot is" : "lots are"} drawn on this same map point
          </summary>
          <ul className="m-0 mt-1.5 flex list-none flex-col p-0">
            {path.samePoint.lots.map((l) => (
              <li key={l.taxkey}>
                <button type="button" onClick={() => onPick(l.taxkey)} className="flex w-full cursor-pointer justify-between gap-3 rounded border-0 bg-transparent px-2 py-1.5 text-left text-[14px] hover:bg-hair">
                  <span>{l.address}</span><span className="text-muted">{taxkeyDashed(l.taxkey)}</span>
                </button>
              </li>
            ))}
          </ul>
          {path.samePoint.total > path.samePoint.lots.length && (
            <div className="mt-1 text-muted">Showing the first {path.samePoint.lots.length}. Search a tax key to reach the others.</div>
          )}
        </details>
      )}
      <ol className="m-0 flex list-none flex-col gap-4 p-0">
        <Step n={1} title="Parcel">
          <div className="text-[14px]">
            {lot.lotArea !== null ? `Lot area ${sf(lot.lotArea)}` : lot.condo ? "Lot area not held: this is a condominium unit, and MPROP does not give its land in square feet" : lot.areaSetAside ? "Lot area not shown: MPROP's figure is more than 10 times the mapped outline of this lot, so this explainer sets it aside" : "Lot area not held in MPROP"}
            {" · Width not held"}
          </div>
          {lot.assessed && (
            <div className="text-[14px] text-muted">
              Assessed value{lot.assessed.year ? ` for ${lot.assessed.year}` : ""}: {dollars(lot.assessed.total)}
              {lot.assessed.total > 0 && lot.assessed.land !== null && lot.assessed.improvements !== null ? ` (land ${dollars(lot.assessed.land)}, improvements ${dollars(lot.assessed.improvements)})` : ""}
              {lot.assessed.exemptTotal ? ` · exempt value ${dollars(lot.assessed.exemptTotal)}` : ""} · City Assessor, from MPROP
            </div>
          )}
          {lot.unitsExisting !== null && <div className="text-[14px] text-muted">MPROP lists {lot.unitsExisting} dwelling {lot.unitsExisting === 1 ? "unit" : "units"} here now</div>}
        </Step>
        <Step n={2} title={`District ${district.name}`}>
          <div className="text-[14px] text-muted">
            {district.rulesLoaded
              ? `${district.family} family of zoning districts · ${scenarioLabel(path.scenario)}`
              : `This explainer has not loaded the rules for ${district.name}. The code is shown as MPROP records it; see the city zoning code for what applies here.`}
          </div>
        </Step>
        {district.rulesLoaded && <>
        <Step n={3} title="Rules that apply">
          {path.uses.map((u) => (
            <div key={u.use} className="flex flex-wrap justify-between gap-x-3 gap-y-1 border-b border-hair py-1.5 text-[14px]">
              <span>{u.use}</span>
              <span className={`inline-block rounded-full bg-hair px-2 py-0.5 text-[13px] ${u.status === "permitted" ? "text-allow" : ""}`}>{u.status}</span>
              {u.conditionSection && (
                <span className="basis-full text-muted">{u.condition ? `Condition (s. ${u.conditionSection}): “${u.condition}”` : `Conditions are in s. ${u.conditionSection}.`}</span>
              )}
              <span className="basis-full text-[13px] text-muted">{cite(u.sections, u.page)}</span>
            </div>
          ))}
          {path.standards.map((s) => (
            <div key={s.metric} className="flex flex-wrap justify-between gap-x-3 gap-y-1 border-b border-hair py-1.5 text-[14px]">
              <span>{METRIC_LABEL[s.metric] ?? s.metric}</span>
              <span>{s.value.toLocaleString("en-US")} {s.unit}</span>
              <span className="basis-full text-[13px] text-muted">{cite(s.sections, s.page)}</span>
            </div>
          ))}
          {path.notHeld.length > 0 && (
            <div className="text-[14px] text-muted">No checked value for {district.name}: {path.notHeld.map((m) => (METRIC_LABEL[m] ?? m).toLowerCase()).join("; ")}.</div>
          )}
          <div className="text-[14px] text-muted">
            {path.unitsByArea !== null && lot.lotArea !== null && path.perUnit !== null
              ? `Arithmetic only: ${sf(lot.lotArea)} ÷ ${sf(path.perUnit)} per unit = ${path.unitsByArea}. `
              : ""}
            Setbacks, height, lot coverage, parking and overlay zones are not modeled, and a lot inside an overlay may have different rules.
          </div>
        </Step>
        <Step n={4} title="Where it says so">
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[14px]">
            {path.sections.map((s) => (
              <li key={s.name}>
                <a href="https://city.milwaukee.gov/zoningcode">{s.name}</a> <span className="text-muted">{s.title.toLowerCase().replace(/^./, (c) => c.toUpperCase())} · begins p. {s.page}</span>
              </li>
            ))}
          </ul>
        </Step>
        </>}
      </ol>
      <section aria-label="Permits" className="flex flex-col gap-1.5 border-t border-line pt-4">
        <div className="text-[15px] font-semibold">Permits issued at this address</div>
        {path.permits.length === 0 ? (
          <div className="text-[14px] text-muted">None matched to this lot.</div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[14px]">
            {path.permits.slice(0, 8).map((p) => (
              <li key={p.recordId} className="flex justify-between gap-3">
                <span>{p.type}{p.newConstruction ? " · new construction" : ""}</span>
                <span className="flex-none text-muted">{longDate(p.issued)}</span>
              </li>
            ))}
            {path.permits.length > 8 && <li className="text-muted">and {path.permits.length - 8} earlier</li>}
          </ul>
        )}
        <div className="text-[13px] text-muted">City building permit file{permitsThrough ? `, issued through ${longDate(permitsThrough)}` : ""}. Matched by address, so a permit filed under a different address is not shown.</div>
      </section>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" aria-expanded={graph} onClick={() => setGraph(!graph)} className="h-11 cursor-pointer rounded-md border border-ink bg-white px-4 text-[15px] font-medium">
          {graph ? "Hide the graph" : "Show the graph"}
        </button>
      </div>
      {graph && <GraphPeek path={path} />}
      <a href={`/ask?lot=${path.lot.taxkey}`} className="text-[14px]">Ask a question about this lot</a>
    </>
  );
}
