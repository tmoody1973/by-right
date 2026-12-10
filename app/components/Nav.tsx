import Link from "next/link";

const VIEWS = [{ key: "lot", href: "/", label: "Lot" }, { key: "find", href: "/find", label: "Find lots" }, { key: "whatif", href: "/whatif", label: "What-if" }, { key: "ask", href: "/ask", label: "Ask" }, { key: "graph", href: "/graph", label: "Graph" }, { key: "cookbook", href: "/cookbook", label: "Cookbook" }] as const;

export default function Nav({ current }: { current: (typeof VIEWS)[number]["key"] }) {
  return (
    <nav aria-label="Views" className="flex flex-wrap gap-1.5">
      {VIEWS.map((v) => (
        <Link key={v.key} href={v.href} aria-current={v.key === current ? "page" : undefined}
          className={`inline-flex h-11 items-center rounded-md px-4 text-[15px] no-underline ${v.key === current ? "bg-ink font-semibold text-white hover:text-white" : "text-ink hover:bg-hair"}`}>
          {v.label}
        </Link>
      ))}
    </nav>
  );
}
