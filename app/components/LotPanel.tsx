"use client";
// The details panel: lot, zone, the rules that apply and where the code says so. Follows Main.dc.html.
import { useState, type ReactNode } from "react";
import GraphPeek from "./GraphPeek";
import { METRIC_LABEL, longDate, scenarioLabel, sf, taxkeyDashed } from "@/lib/format";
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

const cite = (sections: string[], page: number) => `s. ${sections.join(", s. ")} · p. ${page}`;

export default function LotPanel({ path, permitsThrough, forSaleRead }: { path: RulePath; permitsThrough?: string; forSaleRead?: string }) {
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
      <ol className="m-0 flex list-none flex-col gap-4 p-0">
        <Step n={1} title="Parcel">
          <div className="text-[14px]">
            {lot.lotArea !== null ? `Lot area ${sf(lot.lotArea)}` : lot.condo ? "Lot area not held: this is a condominium unit, and MPROP does not give its land in square feet" : "Lot area not held in MPROP"}
            {" · Width not held"}
          </div>
          {lot.unitsExisting !== null && <div className="text-[14px] text-muted">MPROP lists {lot.unitsExisting} dwelling {lot.unitsExisting === 1 ? "unit" : "units"} here now</div>}
        </Step>
        <Step n={2} title={`District ${district.name}`}>
          <div className="text-[14px] text-muted">{district.family} family of residential districts · {scenarioLabel(path.scenario)}</div>
        </Step>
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
          <div className="text-[14px] text-muted">
            {path.unitsByArea !== null && lot.lotArea !== null && path.perUnit !== null
              ? `Arithmetic only: ${sf(lot.lotArea)} ÷ ${sf(path.perUnit)} per unit = ${path.unitsByArea}. `
              : path.perUnit === null
                ? `The checked rules hold no lot-area-per-unit value for ${district.name}, so no unit arithmetic is shown. `
                : "No unit arithmetic is shown because the lot area is not held. "}
            Setbacks, height, lot coverage, parking and overlay zones are not modeled, and a lot inside an overlay may have different rules.
          </div>
        </Step>
        <Step n={4} title="Where it says so">
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[14px]">
            {path.sections.map((s) => (
              <li key={s.name}>
                <a href="https://city.milwaukee.gov/zoningcode">{s.name}</a> <span className="text-muted">{s.title.toLowerCase().replace(/^./, (c) => c.toUpperCase())} · p. {s.page}</span>
              </li>
            ))}
          </ul>
        </Step>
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
    </>
  );
}
