// Cookbook recipes are markdown files in cookbook/. This reads one into its parts. No database here:
// the screens and the checker both use it.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export type Table = { columns: string[]; rows: string[][] };
export type NoteEdit = { file: string; from: string; to: string };
/** One query and the result recorded for it. An edit, if present, is applied to a copy of the vault before the query runs. */
export type Step = { cypher: string; recorded: Table | null; edit: NoteEdit | null; heading: string; note: string };
export type Recipe = { slug: string; number: number; title: string; group: string; level: string; store: string; status: string;
  summary: string; pattern: string; patternNote: string; steps: Step[]; why: string; waiting: string; run: string };

const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));

export function parseRecipe(file: string, text: string): Recipe {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const title = /^# (\d+)\. (.+)$/.exec(lines[0] ?? "");
  if (!title) throw new Error(`${file}: the first line must be "# <number>. <title>"`);
  const field = (name: string) => new RegExp(`^- ${name}: (.+)$`, "m").exec(text)?.[1].trim() ?? "";
  const sections = new Map<string, string[]>([["", []]]);
  const steps: Step[] = [];
  let heading = "", edit: NoteEdit | null = null, noteFor: Step | null = null; // prose after a result table explains that result
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("## ")) {
      heading = line.slice(3).trim();
      noteFor = null;
      sections.set(heading, []);
    } else if (line.startsWith("```cypher") || line.startsWith("```edit")) {
      const end = lines.indexOf("```", i + 1);
      if (end < 0) throw new Error(`${file}: a code block is not closed`);
      const body = lines.slice(i + 1, end);
      if (line.startsWith("```edit")) {
        const [target, from, to] = body;
        if (!target || !from?.startsWith("- ") || !to?.startsWith("+ ")) throw new Error(`${file}: an edit block is a file path, a "- old" line and a "+ new" line`);
        edit = { file: target.trim(), from: from.slice(2), to: to.slice(2) };
      } else {
        steps.push({ cypher: body.join("\n").trim(), recorded: null, edit, heading, note: "" });
        edit = null;
      }
      i = end;
    } else if (line.startsWith("|") && steps.length > 0 && steps[steps.length - 1].recorded === null && /^\|[\s:|-]+\|$/.test(lines[i + 1] ?? "")) {
      let end = i + 2;
      while (lines[end]?.startsWith("|")) end++;
      steps[steps.length - 1].recorded = { columns: cells(line), rows: lines.slice(i + 2, end).map(cells) };
      i = end - 1;
      noteFor = steps[steps.length - 1];
    } else if (noteFor) noteFor.note = `${noteFor.note}\n${line}`.trim();
    else sections.get(heading)!.push(line);
  }
  const prose = (name: string) => (sections.get(name) ?? []).join("\n").trim();
  const intro = prose("").split("\n").filter((l) => l.trim() && !l.startsWith("- ")).join(" ");
  const pattern = prose("The pattern");
  return {
    slug: file.replace(/\.md$/, ""), number: Number(title[1]), title: title[2].trim(), group: field("Group"), level: field("Level"), store: field("Store"),
    status: field("Status"), summary: intro, pattern: (/`([^`]+)`/.exec(pattern)?.[1] ?? "").trim(), patternNote: pattern.replace(/`[^`]+`\s*/, "").trim(),
    steps, why: prose("Why a graph"), waiting: prose("What is missing"), run: prose("Run it").replace(/```\w*\n?|```/g, "").trim(),
  };
}

export const loadRecipes = (dir: string): Recipe[] =>
  readdirSync(dir).filter((f) => /^\d\d-.+\.md$/.test(f)).sort().map((f) => parseRecipe(f, readFileSync(path.join(dir, f), "utf8")));
