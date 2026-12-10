// What kinds of records and links the graph holds, with counts, for the Graph screen's side panel.
import { oncePerStore } from "@/lib/db";
import { respond } from "@/lib/respond";

export const GET = () =>
  respond((handle) =>
    oncePerStore(handle, "schema", async () => ({
      nodes: (await handle.run("MATCH (n) RETURN labels(n)[0] AS label, count(n) AS n ORDER BY label")).map((r) => ({ label: String(r.label), n: Number(r.n) })),
      links: (await handle.run("MATCH ()-[r]->() RETURN type(r) AS type, count(r) AS n ORDER BY type")).map((r) => ({ type: String(r.type), n: Number(r.n) })),
    })),
  );
