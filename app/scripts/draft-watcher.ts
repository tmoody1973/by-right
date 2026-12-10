// The what-if watcher: the one program that writes, and only to the draft scenario of a working copy.
// On start it copies the committed store to store.draft/ (never written back), then every time a rule
// note is saved it re-reads the notes and replaces the draft rules. Run: npm run whatif
import { cpSync, rmSync, watch, writeFileSync } from "node:fs";
import path from "node:path";
import { draftPass } from "../lib/draft.ts";

const root = path.resolve(import.meta.dirname, "../..");
const vault = process.env.BYRIGHT_VAULT ?? path.join(root, "vault");
const source = path.join(root, "store");
const draft = process.env.BYRIGHT_STORE ?? path.join(root, "store.draft");
const statusFile = `${draft}.status.json`;
if (path.resolve(draft) === source) throw new Error("The watcher never writes to the committed store. Point BYRIGHT_STORE at a copy.");

const say = (status: { ok: boolean; message: string }) => {
  writeFileSync(statusFile, JSON.stringify({ ...status, at: new Date().toISOString() }));
  console.log(`${new Date().toLocaleTimeString()}  ${status.message}`);
};

let running = false;
let again = false;
// Saves are handled one at a time; a save that lands mid-pass triggers exactly one more pass afterwards.
async function pass(): Promise<void> {
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    const done = await draftPass(vault, draft);
    say({ ok: true, message: `Draft updated from ${done.rules} rule notes in ${done.ms} ms.` });
  } catch (e) {
    say({ ok: false, message: e instanceof Error ? e.message : String(e) });
  } finally {
    running = false;
    if (again) {
      again = false;
      void pass();
    }
  }
}

rmSync(draft, { recursive: true, force: true });
cpSync(source, draft, { recursive: true });
console.log(`Working copy: ${draft}\nWatching:     ${path.join(vault, "Rule")}\nStop with Ctrl+C.`);
await pass();
let timer: NodeJS.Timeout | undefined;
watch(path.join(vault, "Rule"), () => {
  clearTimeout(timer); // editors often write a file in two or three steps
  timer = setTimeout(() => void pass(), 150);
});
