// The piece of the graph behind this answer, drawn in four columns: lot, zone, rules, sections.
import { METRIC_LABEL } from "@/lib/format";
import type { RulePath } from "@/lib/queries";

export default function GraphPeek({ path }: { path: RulePath }) {
  const rules = [
    ...path.uses.map((u) => ({ label: `${u.use}: ${u.status}`, sections: u.sections })),
    ...path.standards.map((s) => ({ label: `${(METRIC_LABEL[s.metric] ?? s.metric).replace("Minimum", "Min.")}: ${s.value.toLocaleString("en-US")} ${s.unit}`, sections: s.sections })),
  ];
  // The same walk, as a question the Graph screen can run for this lot.
  const bigger = `MATCH (p:Parcel {taxkey: '${path.lot.taxkey}'})-[a:IN_DISTRICT]->(d:District)\nMATCH (r:Rule)-[b:FOR_DISTRICT]->(d)\nMATCH (r)-[c:CITES]->(s:Section)\nRETURN p, a, d, b, r, c, s`;
  const row = 22, top = 34, height = top + Math.max(rules.length, path.sections.length, 1) * row + 8;
  const mid = top + ((rules.length - 1) * row) / 2;
  const x = { lot: 4, zone: 104, rule: 150, section: 425 };
  const width = 496;
  const sy = (name: string) => top + path.sections.findIndex((s) => s.name === name) * row;
  return (
    <figure className="m-0 rounded-md border border-line bg-ground p-2">
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={`Graph for ${path.lot.address}: lot, district ${path.district.name}, ${rules.length} rules, ${path.sections.length} sections`} className="text-[11px]">
        {[["Parcel", x.lot], ["District", x.zone], [`Rule (${path.scenario})`, x.rule], ["Section", x.section]].map(([t, px]) => (
          <text key={String(t)} x={Number(px)} y={14} className="fill-muted">{t}</text>
        ))}
        <line x1={x.lot + 64} y1={mid} x2={x.zone - 4} y2={mid} stroke="#56606B" />
        <text x={x.lot} y={mid + 18} className="fill-muted" fontSize={8}>IN_DISTRICT →</text>
        <text x={x.lot} y={mid + 4} className="fill-ink font-semibold">{path.lot.taxkey}</text>
        <text x={x.zone} y={mid + 4} className="fill-ink font-semibold">{path.district.name}</text>
        {rules.map((r, i) => (
          <g key={r.label}>
            <line x1={x.zone + 30} y1={mid} x2={x.rule - 4} y2={top + i * row} stroke="#B9C0C7" />
            <text x={x.rule} y={top + i * row + 4} className="fill-ink">{r.label}</text>
            {r.sections.map((s) => (
              <line key={s} x1={x.rule + 212} y1={top + i * row} x2={x.section - 4} y2={sy(s)} stroke="#1B58B8" strokeOpacity={0.5} />
            ))}
          </g>
        ))}
        {path.sections.map((s) => (
          <text key={s.name} x={x.section} y={sy(s.name) + 4} className="fill-allow">s. {s.name}</text>
        ))}
      </svg>
      <figcaption className="pt-1 text-[12px] text-muted">Lines to the right of each rule are its CITES links. This is what the rule-path query walks. <a href={`/graph?q=${encodeURIComponent(bigger)}`}>See it bigger on the Graph screen</a></figcaption>
    </figure>
  );
}
