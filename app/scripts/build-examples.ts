// Builds store.example/: the committed store plus a few saved what-if examples, for the public read-only copy.
// Each example is one edit to a rule note, made in a temporary copy of the vault and written by the same
// draftPass the watcher uses. The committed vault and store/ are never written. Run: npm run examples
//
// The numbers are illustrations, not proposals. Where a value changes, the new one is a figure the code
// already uses in a neighbouring zone (named in each label), except the first, which is the edit in the demo video.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DRAFT, draftPass } from "../lib/draft.ts";

const root = path.resolve(import.meta.dirname, "../..");
const out = path.join(root, "store.example");
const EXAMPLES = [
  { scenario: DRAFT, note: "RM4-min-lot-area-per-unit-sf", from: "value: 1200", to: "value: 600", label: "1. RM4: lot area per home, 1,200 to 600 sq ft (the edit in the video)" },
  { scenario: "example-rm1", note: "RM1-min-lot-area-per-unit-sf", from: "value: 2400", to: "value: 1200", label: "2. RM1: lot area per home, 2,400 to 1,200 sq ft (the figure RM2 uses)" },
  { scenario: "example-lb2", note: "LB2-min-lot-area-per-unit-sf", from: "value: 800", to: "value: 300", label: "3. LB2: lot area per home, 800 to 300 sq ft (the figure LB3 uses)" },
  { scenario: "example-rt4", note: "RT4-multi-family-dwelling-use", from: "status: limited", to: "status: permitted", label: "4. RT4: multi-family dwelling, limited to permitted" },
];

rmSync(out, { recursive: true, force: true });
cpSync(path.join(root, "store"), out, { recursive: true });
for (const e of EXAMPLES) {
  const dir = mkdtempSync(path.join(tmpdir(), "byright-example-"));
  try {
    const vault = path.join(dir, "vault");
    cpSync(path.join(root, "vault"), vault, { recursive: true });
    const file = path.join(vault, "Rule", `${e.note}.md`);
    const was = readFileSync(file, "utf8");
    if (was.split(e.from).length !== 2) throw new Error(`${e.note}.md: expected exactly one "${e.from}" line`);
    writeFileSync(file, was.replace(e.from, e.to));
    const done = await draftPass(vault, out, e.scenario, e.label);
    console.log(`${e.scenario}: ${done.rules} rule notes in ${done.ms} ms`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
