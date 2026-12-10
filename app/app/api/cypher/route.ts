// The Graph screen's query box. The question is checked, limited and run read-only in lib/cypher.ts.
import { connection } from "next/server";
import { ask } from "@/lib/cypher";
import { store } from "@/lib/db";

export async function POST(request: Request): Promise<Response> {
  await connection();
  const body: unknown = await request.json().catch(() => null);
  const cypher = body && typeof body === "object" ? (body as { cypher?: unknown }).cypher : null;
  if (typeof cypher !== "string") return Response.json({ ok: false, error: "Send the question as { cypher: \"...\" }." }, { status: 400 });
  try {
    const answer = await ask(store().runLimited, cypher);
    return Response.json(answer, { status: answer.ok ? 200 : 400 });
  } catch (e) {
    console.error("typed question failed", e);
    return Response.json({ ok: false, error: "The zoning data could not be read." }, { status: 500 });
  }
}
