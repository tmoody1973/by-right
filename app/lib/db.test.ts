import assert from "node:assert/strict";
import { cpSync, mkdtempSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { handleFor, oncePerStore, STORE_MARKER } from "./db.ts";

test("the handle is reused until the store changes on disk, then reopened", async () => {
  const copy = path.join(mkdtempSync(path.join(tmpdir(), "byright-")), "store");
  cpSync(path.resolve(import.meta.dirname, "../../store"), copy, { recursive: true });
  const first = handleFor(copy);
  assert.equal(handleFor(copy), first);
  assert.equal(Number((await first.run("MATCH (d:District) RETURN count(d) AS n"))[0].n), 19);
  const later = new Date(Date.now() + 5000);
  utimesSync(path.join(copy, STORE_MARKER), later, later);
  const second = handleFor(copy);
  assert.notEqual(second, first);
  assert.equal(Number((await second.run("MATCH (d:District) RETURN count(d) AS n"))[0].n), 19);
  await assert.rejects(second.run("CREATE (:X)"));

  let reads = 0;
  const read = () => { reads++; return Promise.resolve(reads); };
  assert.equal(await oncePerStore(second, "k", read), 1);
  assert.equal(await oncePerStore(second, "k", read), 1);
  assert.equal(await oncePerStore(first, "k", read), 2);
  await assert.rejects(oncePerStore(second, "bad", () => Promise.reject(new Error("no"))));
  assert.equal(await oncePerStore(second, "bad", () => Promise.resolve("ok")), "ok");
});
