"use client";
// Draws an answer as records (circles) and links (arrows). Each kind of record gets its own column,
// in the order a question usually walks them, so a path reads left to right and never moves.
import type { GLink, GNode } from "@/lib/cypher";

const ORDER = ["Permit", "Parcel", "District", "Rule", "Use", "Section", "Scenario", "Policy", "Recommendation", "Source"];
export const KIND_COLOR: Record<string, string> = {
  Parcel: "#1B58B8", District: "#D9730D", Rule: "#1B1F23", Use: "#6C9FE6", Section: "#56606B", Permit: "#CDB892", Scenario: "#A9B1B9", Source: "#A9B1B9",
};
const PER_COLUMN = 40;
const [COL, ROW, TOP, R] = [250, 26, 44, 7];

export const kindOf = (n: GNode) => n.labels[0] ?? "Record";
export function caption(n: GNode): string {
  const p = n.properties;
  const text = kindOf(n) === "Parcel" ? p.address : kindOf(n) === "Permit" ? p.record_id : p.name;
  return String(text ?? n.id);
}

export default function ResultGraph({ nodes, links, picked, onPick }: { nodes: GNode[]; links: GLink[]; picked: string | null; onPick: (id: string) => void }) {
  const kinds = [...new Set(nodes.map(kindOf))].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b));
  const columns = kinds.map((kind) => {
    const all = nodes.filter((n) => kindOf(n) === kind).sort((a, b) => caption(a).localeCompare(caption(b), "en", { numeric: true }));
    return { kind, shown: all.slice(0, PER_COLUMN), hidden: Math.max(0, all.length - PER_COLUMN) };
  });
  const at = new Map<string, { x: number; y: number }>();
  columns.forEach((c, ci) => c.shown.forEach((n, ri) => at.set(n.id, { x: 16 + ci * COL, y: TOP + ri * ROW })));
  const drawn = links.filter((l) => at.has(l.from) && at.has(l.to));
  const width = Math.max(columns.length, 1) * COL;
  const height = TOP + Math.max(...columns.map((c) => c.shown.length + (c.hidden ? 1 : 0)), 1) * ROW;
  const kindById = new Map(nodes.map((n) => [n.id, kindOf(n)]));
  const patterns = [...new Set(drawn.map((l) => `${kindById.get(l.from)} —${l.type}→ ${kindById.get(l.to)}`))].sort();

  return (
    <div className="flex flex-col gap-3">
      <ul aria-label="Links in this answer" className="m-0 flex list-none flex-wrap gap-2 p-0 text-[13px]">
        {patterns.map((p) => <li key={p} className="rounded bg-hair px-2 py-1 font-mono text-[12px]">{p}</li>)}
      </ul>
      <div className="overflow-auto rounded-md border border-line bg-white">
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`${nodes.length} records and ${links.length} links`} className="block text-[12px]">
          <defs>
            <marker id="tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#8A939C" /></marker>
          </defs>
          {columns.map((c, ci) => (
            <text key={c.kind} x={16 + ci * COL - R} y={20} className="fill-muted font-semibold">{c.kind} ({c.shown.length + c.hidden})</text>
          ))}
          {drawn.map((l) => {
            const [a, b] = [at.get(l.from)!, at.get(l.to)!];
            const lit = picked === l.from || picked === l.to;
            // The arrow stops short of the circle it points at.
            const [dx, dy] = [b.x - a.x, b.y - a.y];
            const len = Math.hypot(dx, dy) || 1;
            return (
              <line key={l.id} x1={a.x} y1={a.y} x2={b.x - (dx / len) * (R + 2)} y2={b.y - (dy / len) * (R + 2)}
                stroke={lit ? "#1B1F23" : "#B9C0C7"} strokeWidth={lit ? 1.6 : 1} strokeOpacity={picked && !lit ? 0.35 : 1} markerEnd="url(#tip)" />
            );
          })}
          {columns.map((c, ci) => (
            <g key={c.kind}>
              {c.shown.map((n) => {
                const p = at.get(n.id)!;
                return (
                  <g key={n.id} role="button" tabIndex={0} aria-pressed={picked === n.id} aria-label={`${c.kind} ${caption(n)}`} className="cursor-pointer outline-none"
                    onClick={() => onPick(n.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(n.id); } }}>
                    <circle cx={p.x} cy={p.y} r={R} fill={KIND_COLOR[c.kind] ?? "#A9B1B9"} stroke={picked === n.id ? "#1B1F23" : "#fff"} strokeWidth={picked === n.id ? 3 : 1.5} />
                    <text x={p.x + R + 6} y={p.y + 4} paintOrder="stroke" stroke="#fff" strokeWidth={4} strokeLinejoin="round" className={picked === n.id ? "fill-ink font-semibold" : "fill-ink"}>{caption(n).slice(0, 30)}{caption(n).length > 30 ? "…" : ""}</text>
                  </g>
                );
              })}
              {c.hidden > 0 && <text x={16 + ci * COL - R} y={TOP + c.shown.length * ROW + 4} className="fill-muted">and {c.hidden} more (see Table)</text>}
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
