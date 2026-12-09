// Shared shape for every database route: wait for a real request (Next 16 would otherwise run the
// handler once at build time and serve that answer forever), run the query, turn null into a 404.
import { connection } from "next/server";
import { store, type Handle } from "./db";

export async function respond(work: (handle: Handle) => Promise<unknown | null>): Promise<Response> {
  await connection();
  try {
    const data = await work(store());
    return data === null ? Response.json({ error: "Not found" }, { status: 404 }) : Response.json(data);
  } catch (e) {
    console.error("store query failed", e);
    return Response.json({ error: "The zoning data could not be read." }, { status: 500 });
  }
}
