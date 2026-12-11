// Records the running By Right app for the demo video. Nothing here is a mockup:
// every frame is a screenshot of the real app answering from the Relate store.
//
// Needs both copies of the app running (see README "Setup and run"):
//   main app on :3312, what-if app + draft watcher on :3311.
// Usage: node video/capture/capture.mjs [clip ...]   (default: all clips)
//
// ponytail: frames are screenshots taken as fast as the browser allows (about
// 10 a second), stitched at their real timestamps. Sharp text, slightly steppy
// motion. Swap for a native screen recorder if smooth map pans ever matter.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../..");
const OUT = path.join(REPO, "video/assets/footage");
const FRAMES = process.env.CAPTURE_FRAMES ?? path.join(REPO, "video/capture/.frames");
const MAIN = process.env.BYRIGHT_MAIN ?? "http://localhost:3312";
const WHATIF = process.env.BYRIGHT_WHATIF ?? "http://localhost:3311";
const PLAYWRIGHT = process.env.PLAYWRIGHT_DIR ?? path.join(os.homedir(), ".npm-global/lib/node_modules/@playwright/mcp/node_modules/");
const RULE = path.join(REPO, "vault/Rule/RM4-min-lot-area-per-unit-sf.md");
const LOT = "3480615000";
const SCALE = 1.5; // 1280x720 page drawn at 1920x1080

const { chromium } = createRequire(PLAYWRIGHT)("playwright");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CURSOR = `(() => {
  const add = () => {
    if (document.getElementById("__cursor")) return;
    const c = document.createElement("div");
    c.id = "__cursor";
    c.style.cssText = "position:fixed;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px)";
    c.innerHTML = '<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2 L3 18 L7.5 14 L10.5 20.5 L13 19.3 L10 13 L16 13 Z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(c);
    addEventListener("mousemove", (e) => { c.style.transform = "translate(" + (e.clientX - 3) + "px," + (e.clientY - 2) + "px)"; }, true);
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", add); else add();
})();`;

let pos = { x: 640, y: 360 };
async function glide(page, x, y, ms = 700) {
  const from = { ...pos };
  const steps = Math.max(6, Math.round(ms / 30));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e);
    await sleep(ms / steps);
  }
  pos = { x, y };
}
async function glideTo(page, locator, ms) {
  const b = await locator.boundingBox();
  if (!b) throw new Error("nothing to point at: " + locator);
  await glide(page, b.x + Math.min(b.width / 2, 120), b.y + b.height / 2, ms);
}
const box = async (locator) => {
  const b = await locator.first().boundingBox().catch(() => null);
  return b && { x: Math.round(b.x * SCALE), y: Math.round(b.y * SCALE), w: Math.round(b.width * SCALE), h: Math.round(b.height * SCALE) };
};

async function record(page, name, run) {
  const dir = path.join(FRAMES, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const frames = [];
  const marks = {};
  let on = true;
  const t0 = Date.now();
  const mark = (label, extra) => { marks[label] = { t: +((Date.now() - t0) / 1000).toFixed(2), ...extra }; };
  const loop = (async () => {
    for (let i = 0; on; i++) {
      const file = `f${String(i).padStart(5, "0")}.jpg`;
      const t = Date.now() - t0;
      await page.screenshot({ path: path.join(dir, file), type: "jpeg", quality: 95, caret: "initial" });
      frames.push({ file, t });
    }
  })();
  try { await run(mark); } finally { on = false; await loop; }
  const end = Date.now() - t0;
  const list = ["ffconcat version 1.0"];
  frames.forEach((f, i) => list.push(`file '${f.file}'`, `duration ${(((frames[i + 1]?.t ?? end) - f.t) / 1000).toFixed(3)}`));
  list.push(`file '${frames.at(-1).file}'`);
  writeFileSync(path.join(dir, "list.txt"), list.join("\n"));
  mkdirSync(OUT, { recursive: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(dir, "list.txt"),
    "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "12", "-preset", "slow", "-g", "15", "-movflags", "+faststart", path.join(OUT, `${name}.mp4`)]);
  const report = { clip: name, seconds: +(end / 1000).toFixed(2), frames: frames.length, marks };
  writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
}

const clips = {
  // A neighbor looks up the lot: lot -> zone -> rules -> sections.
  async lot(page) {
    await page.goto(MAIN + "/", { waitUntil: "networkidle" });
    await sleep(1500);
    await record(page, "lot", async (mark) => {
      await sleep(700);
      const q = page.locator("#q");
      await glideTo(page, q, 800);
      await q.click();
      mark("typing");
      await page.keyboard.type("2120 N 40TH", { delay: 115 });
      const hit = page.locator('ul[aria-label="Matching lots"] li').first();
      await hit.waitFor({ timeout: 10000 });
      mark("matches", { text: (await hit.innerText()).replace(/\s+/g, " ") });
      await sleep(900);
      await glideTo(page, hit, 500);
      await sleep(250);
      await hit.locator("button").first().click().catch(() => hit.click());
      mark("picked");
      await page.getByText("Rules that apply").waitFor({ timeout: 15000 });
      mark("answered");
      await sleep(4200); // map settles on the lot
      mark("settled", { panel: await box(page.locator("aside, section").filter({ hasText: "Rules that apply" }).last()), label: await box(page.getByText("2120 N 40TH ST · RT4")) });
      const rules = page.getByText("Rules that apply");
      await glideTo(page, rules, 700);
      // Scroll the panel itself, in small steps, so the scroll always lands where we mean it to.
      const scrollTo = async (text, fromTop) => {
        const delta = await page.evaluate(([t, top]) => {
          const el = [...document.querySelectorAll("aside *")].find((e) => e.childElementCount === 0 && e.textContent.trim() === t);
          const aside = el.closest("aside");
          return Math.round(el.getBoundingClientRect().top - aside.getBoundingClientRect().top - top);
        }, [text, fromTop]);
        for (let i = 0; i < 24; i++) { await page.evaluate((d) => document.querySelector("aside").scrollBy(0, d), delta / 24); await sleep(45); }
      };
      await scrollTo("Rules that apply", 24);
      mark("scrolled", { rules: await box(rules) });
      await sleep(3200);
      await scrollTo("Single-family dwelling", 150);
      mark("scrolled2", { single: await box(page.getByText("Single-family dwelling", { exact: true })), two: await box(page.getByText("Two-family dwelling", { exact: true })) });
      await sleep(3800);
    });
  },

  // A builder turns the same path around: which for-sale lots permit a two-family home?
  async find(page) {
    await page.goto(MAIN + "/find", { waitUntil: "networkidle" });
    await sleep(2500);
    const heading = page.locator('section[aria-label="Results"] h2');
    await record(page, "find", async (mark) => {
      mark("start", { heading: await heading.innerText().catch(() => null), two: await box(page.locator('button[aria-pressed="true"]')) });
      await sleep(1800);
      const sale = page.getByLabel("Listed for sale by the City");
      await glideTo(page, sale, 900);
      await sleep(300);
      const before = await heading.innerText().catch(() => "");
      await sale.check();
      mark("ticked", { box: await box(sale) });
      await page.waitForFunction((b) => document.querySelector('section[aria-label="Results"] h2')?.textContent !== b, before, { timeout: 15000 });
      mark("answered", { heading: await heading.innerText() });
      await sleep(2200);
      await glide(page, 1100, 430, 600);
      for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, 34); await sleep(70); }
      mark("scrolled", { heading: await box(heading), zones: await page.locator('section[aria-label="Results"] p').allInnerTexts() });
      await sleep(3500);
    });
  },

  // A council member changes one number in one note; the watcher redraws the draft.
  async whatif(page) {
    const original = readFileSync(RULE, "utf8");
    if (!/^value: 1200$/m.test(original)) throw new Error("RM4 note is not at its committed value; refusing to record");
    const state = async () => (await (await fetch(WHATIF + "/api/diff")).json());
    try {
      await page.goto(WHATIF + "/whatif", { waitUntil: "networkidle" });
      await sleep(2500);
      const h1 = page.locator("h1");
      await record(page, "whatif", async (mark) => {
        mark("start", { h1: await h1.innerText() });
        await sleep(2200);
        writeFileSync(RULE, original.replace(/^value: 1200$/m, "value: 600"));
        mark("saved");
        await page.waitForFunction(() => /change/.test(document.querySelector("h1")?.textContent ?? ""), null, { timeout: 60000 });
        mark("answered", { h1: await h1.innerText(), card: await box(page.locator('section[aria-label^="Changed rule"]')) });
        await sleep(4500);
        await glide(page, 1100, 420, 600);
        for (let i = 0; i < 16; i++) { await page.mouse.wheel(0, 34); await sleep(70); }
        mark("scrolled", { affected: await box(page.locator('section[aria-label="Lots affected"]')), text: (await page.locator('section[aria-label="Lots affected"]').innerText()).replace(/\s+/g, " ").slice(0, 400) });
        await sleep(4000);
      });
    } finally {
      writeFileSync(RULE, original); // always put the law back
      for (let i = 0; i < 60; i++) { if ((await state()).changed.length === 0) break; await sleep(1000); }
      console.log("rule note restored; draft edits now:", (await state()).changed.length);
    }
  },

  // The graph itself: start on the sample lot, put our lot's tax key in the query, press Run.
  // (The screen runs a query as it loads, so the change of lot is what shows Run doing something.)
  async graph(page) {
    const cypher = `MATCH (p:Parcel {taxkey: '${LOT}'})-[a:IN_DISTRICT]->(d:District)\nMATCH (r:Rule)-[b:FOR_DISTRICT]->(d)\nMATCH (r)-[c:CITES]->(s:Section)\nRETURN p, a, d, b, r, c, s`;
    await page.goto(MAIN + "/graph", { waitUntil: "networkidle" });
    await sleep(2500);
    const stats = page.getByText(/ms in Relate/);
    const cy = page.locator("#cy");
    await record(page, "graph", async (mark) => {
      mark("start", { stats: await stats.innerText().catch(() => null), query: await box(cy) });
      await sleep(1500);
      await glideTo(page, cy, 700);
      await cy.click();
      await page.keyboard.press("ControlOrMeta+A");
      await sleep(350);
      await page.keyboard.insertText(cypher);
      mark("typed");
      await sleep(1500);
      const run = page.getByRole("button", { name: "Run", exact: true });
      await glideTo(page, run, 700);
      await sleep(300);
      await run.click();
      mark("ran");
      await page.getByText("2120 N 40TH ST").first().waitFor({ timeout: 10000 });
      mark("answered", { stats: await stats.innerText(), statsBox: await box(stats), lot: await box(page.getByText("2120 N 40TH ST")), rule: await box(page.getByText("Rule (10)")), section: await box(page.getByText("Section (3)")) });
      await glide(page, 620, 610, 700);
      await sleep(5500);
    });
  },

  // Plain words in, section of the code out: vector search and traversal in one statement.
  async ask(page) {
    await page.goto(MAIN + "/ask?lot=" + LOT, { waitUntil: "networkidle" });
    await sleep(2000);
    await record(page, "ask", async (mark) => {
      await sleep(1200);
      const example = page.getByRole("button", { name: "Can I build a duplex?" });
      await glideTo(page, example, 800);
      await sleep(250);
      await example.click();
      mark("asked");
      const answer = page.locator("h2").filter({ hasText: /^s\. / }).first();
      await answer.waitFor({ timeout: 60000 });
      mark("answered", { first: await answer.innerText(), box: await box(answer), all: await page.locator("h2").allInnerTexts() });
      await sleep(5000);
    });
  },
};

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(clips);
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const name of wanted) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SCALE });
    await ctx.addInitScript(CURSOR);
    const page = await ctx.newPage();
    pos = { x: 640, y: 360 };
    try { await clips[name](page); } catch (e) { console.error(`clip ${name} failed:`, e.message.split("\n")[0]); process.exitCode = 1; }
    await ctx.close();
  }
} finally {
  await browser.close();
}
