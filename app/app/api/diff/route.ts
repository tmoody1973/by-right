// What the draft changes, compared with current law, plus the watcher's last message if it is running.
import { readFileSync } from "node:fs";
import { scenarioDiff } from "@/lib/queries";
import { respond } from "@/lib/respond";

function watcher(): { ok: boolean; message: string; at: string } | null {
  if (!process.env.BYRIGHT_STORE) return null;
  try {
    return JSON.parse(readFileSync(`${process.env.BYRIGHT_STORE}.status.json`, "utf8"));
  } catch {
    return null; // the watcher has not started
  }
}

export const GET = () => respond(async ({ run }) => ({ ...(await scenarioDiff(run)), watcher: watcher(), canReset: Boolean(process.env.BYRIGHT_VAULT) }));
