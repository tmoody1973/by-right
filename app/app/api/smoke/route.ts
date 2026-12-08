// Milestone 0 smoke test only. Removed in Task 10.
import { connection } from "next/server";
import { Database } from "@relate/relate";

let shared: Database | null = null;

export async function GET(request: Request) {
  // Without this, Next 16 runs the handler once at build time and serves that answer forever.
  await connection();
  const store = process.env.SMOKE_STORE;
  if (!store) return new Response("Not found", { status: 404 });
  const reused = new URL(request.url).searchParams.get("reuse") === "1";
  try {
    const t0 = performance.now();
    const db = reused ? (shared ??= Database.open(store, { readOnly: true })) : Database.open(store, { readOnly: true });
    const conn = db.connect();
    const t1 = performance.now();
    try {
      const count = await conn.queryAsync("MATCH (p:Parcel) RETURN count(p) AS n");
      const beat = await conn.queryAsync("MATCH (h:SmokeBeat) RETURN h.n AS beat");
      const t2 = performance.now();
      return Response.json({
        n: Number(count.rows[0]?.n),
        beat: beat.rows[0] ? Number(beat.rows[0].beat) : null,
        open_ms: Math.round(t1 - t0),
        query_ms: Math.round(t2 - t1),
        reused,
      });
    } finally {
      conn.close();
      if (!reused) db.close();
    }
  } catch (e) {
    const err = e as Error & { code?: string };
    console.error("smoke route failed", err);
    return Response.json({ error: err.message, kind: err.code ?? err.name }, { status: 500 });
  }
}
