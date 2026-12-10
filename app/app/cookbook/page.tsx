import type { Metadata } from "next";
import CookbookIndex from "@/components/CookbookIndex";
import Nav from "@/components/Nav";
import MetaFooter from "@/components/MetaFooter";
import { cookbook } from "@/lib/cookbook";

export const metadata: Metadata = { title: "By Right: cookbook" };

export default function CookbookPage() {
  const cards = cookbook().map(({ slug, number, title, group, level, status, summary }) => ({ slug, number, title, group, level, status, summary }));
  return (
    <div className="flex min-h-screen flex-col bg-ground">
      <header className="flex flex-wrap items-center gap-x-7 gap-y-4 border-b border-line bg-white px-6 py-3.5">
        <div className="font-head text-[22px] font-semibold">By Right</div>
        <Nav current="cookbook" />
      </header>
      <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col gap-[18px] p-6">
        <div className="flex flex-col gap-1.5">
          <h1 className="m-0 font-head text-[26px] font-semibold leading-[1.2]">Cookbook</h1>
          <p className="m-0 max-w-[70ch] text-[15px] text-muted">Recipes that answer one zoning question each, with a small sample of Milwaukee parcels and plain Cypher. Every recorded result is checked against Relate on each change to the repository. Recipes marked &quot;Waiting on data&quot; show no result.</p>
        </div>
        <CookbookIndex cards={cards} />
      </main>
      <MetaFooter scenario="current" />
    </div>
  );
}
