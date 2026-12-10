// "Reset draft": puts each edited note's value back to current law. It writes rule notes, never the store;
// the watcher then sees the saved notes and rebuilds the draft. Only offered where the app was started
// for what-if work on this computer (BYRIGHT_VAULT set), never on a hosted copy.
import { connection } from "next/server";
import { store } from "@/lib/db";
import { resetDraft } from "@/lib/draft";
import { scenarioDiff } from "@/lib/queries";

export async function POST(): Promise<Response> {
  await connection();
  const vault = process.env.BYRIGHT_VAULT;
  if (!vault) return Response.json({ error: "Reset is only available while the what-if watcher is running on this computer." }, { status: 403 });
  try {
    const { changed } = await scenarioDiff(store().run);
    return Response.json({ restored: resetDraft(vault, changed) });
  } catch (e) {
    console.error("draft reset failed", e);
    return Response.json({ error: "The draft could not be reset." }, { status: 500 });
  }
}
