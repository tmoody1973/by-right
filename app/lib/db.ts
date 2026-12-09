// One shared read-only handle on the store. A read-only handle is a frozen photograph taken when it
// opened (decision 002), so it is retaken when the store's manifest changes on disk.
import { statSync } from "node:fs";
import path from "node:path";
import { Database } from "@relate/relate";
import type { Run } from "./queries.ts";

export const STORE_MARKER = "manifest.json";
export type Handle = { run: Run; openedAt: number; once: Map<string, Promise<unknown>> };

// Kept on globalThis so every bundle in the server shares one handle: the graph is held in memory once.
const shared = globalThis as { __byRightStores?: Map<string, { stamp: number; handle: Handle }> };
const open = (shared.__byRightStores ??= new Map());

export function handleFor(storePath: string): Handle {
  // ponytail: watches the manifest only, which a rebuild always rewrites. The draft-scenario writer
  // (Milestone 5) appends to wal/ instead; add its stamp here when that lands.
  const stamp = statSync(path.join(storePath, STORE_MARKER)).mtimeMs;
  const held = open.get(storePath);
  if (held && held.stamp === stamp) return held.handle;
  const conn = Database.open(storePath, { readOnly: true }).connect();
  // The previous handle is left for the garbage collector: a request may still be reading from it.
  const handle: Handle = {
    openedAt: Date.now(),
    once: new Map(),
    run: async (cypher, params) => (await conn.queryAsync(cypher, params ?? {})).rows as unknown as Record<string, unknown>[],
  };
  open.set(storePath, { stamp, handle });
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
