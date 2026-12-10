// One shared read-only handle on the store. A read-only handle is a frozen photograph taken when it
// opened (decision 002), so it is retaken when the store's manifest changes on disk.
import { statSync } from "node:fs";
import path from "node:path";
import { Database } from "@relate/relate";
import type { Run } from "./queries.ts";

export const STORE_MARKER = "manifest.json";
// runLimited is for questions a visitor types on the Graph screen: same store, its own connection, stopped after a few seconds.
export type Handle = { run: Run; runLimited: Run; openedAt: number; once: Map<string, Promise<unknown>> };
const TYPED_QUESTION_MS = 5000;

// Kept on globalThis so every bundle in the server shares one handle: the graph is held in memory once.
const shared = globalThis as { __byRightStores?: Map<string, { stamp: number; handle: Handle; close: (afterMs: number) => void }> };
const open = (shared.__byRightStores ??= new Map());

const GRACE_MS = 60_000; // longer than any request this app makes

export function handleFor(storePath: string, graceMs = GRACE_MS): Handle {
  // ponytail: watches the manifest only, which a rebuild always rewrites. The draft-scenario writer
  // (Milestone 5) appends to wal/ instead; add its stamp here when that lands.
  const stamp = statSync(path.join(storePath, STORE_MARKER)).mtimeMs;
  const held = open.get(storePath);
  if (held && held.stamp === stamp) return held.handle;
  // A request may still be reading from the previous handle, so it is closed after a grace period
  // rather than at once. Left open, each reopen kept about 230 MB (measured in review).
  held?.close(graceMs);
  const db = Database.open(storePath, { readOnly: true });
  const conn = db.connect();
  const typed = db.connect();
  typed.setStatementTimeout(TYPED_QUESTION_MS);
  const handle: Handle = {
    openedAt: Date.now(),
    once: new Map(),
    run: async (cypher, params) => (await conn.queryAsync(cypher, params ?? {})).rows as unknown as Record<string, unknown>[],
    runLimited: async (cypher, params) => (await typed.queryAsync(cypher, params ?? {})).rows as unknown as Record<string, unknown>[],
  };
  // Relate refuses to close while a query is still running on the connection, so a refused close is tried again.
  const close = (afterMs: number, triesLeft = 20) => {
    setTimeout(() => {
      try {
        conn.close();
        typed.close();
        db.close();
      } catch (e) {
        if (triesLeft > 0) close(Math.max(afterMs, 50), triesLeft - 1);
        else console.error("a replaced store handle could not be closed", e);
      }
    }, afterMs).unref();
  };
  open.set(storePath, { stamp, handle, close });
  return handle;
}

export const store = (): Handle => handleFor(process.env.BYRIGHT_STORE ?? path.resolve(process.cwd(), "../store"));

// Every lot's position is the same for every visitor, so it is read once per opened store.
// Kept on the handle, so start-up code and route handlers share it and a reopened store starts fresh.
export function oncePerStore<T>(handle: Handle, key: string, read: () => Promise<T>): Promise<T> {
  const perStore = handle.once;
  if (!perStore.has(key)) {
    const pending = read();
    pending.catch(() => perStore.delete(key)); // a failed read is not remembered
    perStore.set(key, pending);
  }
  return perStore.get(key) as Promise<T>;
}
