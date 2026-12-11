// What the draft changes, compared with current law, plus the watcher's last message if it is running.
import { readFileSync } from "node:fs";
import { savedExamples, scenarioDiff } from "@/lib/queries";
import { respond } from "@/lib/respond";

function watcher(): { ok: boolean; message: string; at: string } | null {
  if (!process.env.BYRIGHT_STORE) return null;
  try {
    return JSON.parse(readFileSync(`${process.env.BYRIGHT_STORE}.status.json`, "utf8"));
  } catch {
    return null; // the watcher has not started
  }
}

// ?scenario= picks a saved example. Only a name that is in the store's own list is used; anything else shows the draft.
export const GET = (request: Request) => respond(async ({ run }) => {
  const examples = await savedExamples(run);
  const asked = new URL(request.url).searchParams.get("scenario");
  const scenario = examples.find((e) => e.name === asked)?.name ?? "draft";
  return { ...(await scenarioDiff(run, scenario)), scenario, examples, watcher: watcher(), canReset: Boolean(process.env.BYRIGHT_VAULT) };
});
