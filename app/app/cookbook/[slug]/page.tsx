import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CopyButton from "@/components/CopyButton";
import Nav from "@/components/Nav";
import MetaFooter from "@/components/MetaFooter";
import { cookbook } from "@/lib/cookbook";

type Props = { params: Promise<{ slug: string }> };
export const generateStaticParams = () => cookbook().map((r) => ({ slug: r.slug }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const recipe = cookbook().find((r) => r.slug === slug);
  return { title: recipe ? `By Right cookbook: ${recipe.title}` : "By Right: cookbook" };
}

// Recipe prose uses `code` spans and nothing else; this keeps them as code without a markdown library.
const prose = (text: string) => text.split(/(`[^`]+`)/).map((part, i) => (part.startsWith("`") ? <code key={i}>{part.slice(1, -1)}</code> : part));
const card = "flex flex-col gap-2.5 rounded-md border border-line bg-white p-4";
const label = "m-0 text-[12px] font-normal uppercase tracking-[0.04em] text-muted";

export default async function RecipePage({ params }: Props) {
  const { slug } = await params;
  const all = cookbook();
  const at = all.findIndex((r) => r.slug === slug);
  if (at < 0) notFound();
  const recipe = all[at], next = all[at + 1];
  return (
    <div className="flex min-h-screen flex-col bg-ground">
      <header className="flex flex-wrap items-center gap-x-7 gap-y-4 border-b border-line bg-white px-6 py-3.5">
        <div className="font-head text-[22px] font-semibold">By Right</div>
        <Nav current="cookbook" />
      </header>
      <main className="mx-auto flex w-full max-w-[860px] flex-1 flex-col gap-[18px] p-6">
        <Link href="/cookbook" className="text-[14px]">All recipes</Link>
        <div className="flex flex-col gap-1.5">
          <div className={label}>{recipe.group} / {recipe.level}</div>
          <h1 className="m-0 font-head text-[26px] font-semibold leading-[1.2]">{recipe.title}</h1>
          <p className="m-0 text-[15px]">{prose(recipe.summary)}</p>
          <p className="m-0 text-[13px] text-muted">{recipe.steps.length > 0 ? <>{recipe.status} against <code>{recipe.store}</code></> : recipe.status}</p>
        </div>
        <section className={card}>
          <h2 className={label}>The pattern</h2>
          <pre className="m-0 overflow-auto text-[13px]">{recipe.pattern}</pre>
          {recipe.patternNote && <p className="m-0 text-[14px]">{prose(recipe.patternNote)}</p>}
        </section>
        {recipe.waiting && <section className={card}><h2 className={label}>What is missing</h2><p className="m-0 text-[14px]">{prose(recipe.waiting)}</p></section>}
        {recipe.steps.map((step, n) => (
          <section key={n} className={card} aria-label={step.heading}>
            {step.edit && (
              <>
                <h2 className={label}>The edit</h2>
                <div className="font-mono text-[12px] text-muted">{step.edit.file}</div>
                <pre className="m-0 overflow-auto rounded-md bg-hair p-2.5 text-[13px]">- {step.edit.from}{"\n"}+ {step.edit.to}</pre>
              </>
            )}
            <div className="flex items-center justify-between gap-3"><h2 className={label}>{step.heading}</h2><CopyButton text={step.cypher} /></div>
            <pre className="m-0 overflow-auto rounded-md bg-hair p-3 text-[13px]">{step.cypher}</pre>
            {step.recorded && (
              <>
                <h3 className={label}>Recorded result</h3>
                <div className="overflow-auto">
                  <table className="w-full border-collapse text-[13px]">
                    <thead><tr>{step.recorded.columns.map((c) => <th key={c} scope="col" className="border-b border-line px-2 py-1.5 text-left font-mono font-normal text-muted">{c}</th>)}</tr></thead>
                    <tbody>{step.recorded.rows.map((row, r) => <tr key={r} className="border-b border-hair">{row.map((v, c) => <td key={c} className="px-2 py-1.5">{v === "" ? <span className="text-muted">none recorded</span> : v}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              </>
            )}
            {step.note && <p className="m-0 text-[13px] text-muted">{prose(step.note)}</p>}
          </section>
        ))}
        {recipe.run && <section className={card}><h2 className={label}>Run it</h2><pre className="m-0 overflow-auto text-[13px]">{recipe.run}</pre></section>}
        {recipe.why && <section className={card}><h2 className={label}>Why a graph</h2><p className="m-0 text-[14px]">{prose(recipe.why)}</p></section>}
        {next && <Link href={`/cookbook/${next.slug}`} className="text-[14px]">Next: {next.title}</Link>}
      </main>
      <MetaFooter scenario="current" />
    </div>
  );
}
