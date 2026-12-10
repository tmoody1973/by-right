// Ask in plain words: nearest code sections to the question, with the lot's rules that cite them. No model key involved.
import { connection } from "next/server";
import { askLaw } from "@/lib/ask";
import { store } from "@/lib/db";

export async function GET(request: Request): Promise<Response> {
  await connection();
  const q = new URL(request.url).searchParams;
  const lot = q.get("lot");
  if (lot !== null && !/^\d{10}$/.test(lot)) return Response.json({ error: "A tax key is ten digits." }, { status: 400 });
  try {
    return Response.json(await askLaw(store().run, q.get("q") ?? "", lot));
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (/^A question must|^No lot has/.test(message)) return Response.json({ error: message }, { status: 400 });
    console.error("ask failed", e);
    return Response.json({ error: "The question could not be answered. The first question after a fresh install downloads a 130 MB model and needs a network connection." }, { status: 500 });
  }
}
