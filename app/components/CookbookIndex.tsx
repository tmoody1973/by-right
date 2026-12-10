"use client";
// The list of recipes, with a search box and a level filter.
import Link from "next/link";
import { useState } from "react";

export type Card = { slug: string; number: number; title: string; group: string; level: string; status: string; summary: string };
const LEVELS = ["All levels", "Beginner", "Intermediate", "Advanced"];

export default function CookbookIndex({ cards }: { cards: Card[] }) {
  const [text, setText] = useState("");
  const [level, setLevel] = useState(LEVELS[0]);
  const words = text.toLowerCase().trim();
  const shown = cards.filter((c) => (level === LEVELS[0] || c.level === level) && (!words || `${c.title} ${c.summary} ${c.group}`.toLowerCase().includes(words)));
  return (
    <>
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="find-recipe" className="text-[12px] text-muted">Search recipes</label>
          <input id="find-recipe" value={text} onChange={(e) => setText(e.target.value)} className="box-border h-11 w-64 rounded-md border border-field bg-white px-3 text-[15px]" />
        </div>
        <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0">
          <legend className="p-0 pb-1.5 text-[12px] text-muted">Level</legend>
          {LEVELS.map((l) => (
            <button key={l} type="button" aria-pressed={l === level} onClick={() => setLevel(l)}
              className={`h-11 cursor-pointer rounded-md border px-3.5 text-[15px] ${l === level ? "border-ink bg-ink font-semibold text-white" : "border-field bg-white text-ink"}`}>{l}</button>
          ))}
        </fieldset>
      </div>
      <p aria-live="polite" className="m-0 text-[13px] text-muted">{shown.length} of {cards.length} recipes</p>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3.5 p-0">
        {shown.map((c) => (
          <li key={c.slug}>
            <Link href={`/cookbook/${c.slug}`} className="flex h-full flex-col gap-2 rounded-md border border-line bg-white p-4 text-ink no-underline hover:border-ink">
              <span className="text-[12px] uppercase tracking-[0.04em] text-muted">{c.group} / {c.level}</span>
              <span className="font-head text-[18px] font-semibold leading-[1.25]">{c.number}. {c.title}</span>
              <span className="text-[14px] text-muted">{c.summary}</span>
              <span className="mt-auto pt-1 text-[13px] font-semibold">{c.status}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
