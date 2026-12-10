"use client";
import { useState } from "react";

export default function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="h-11 cursor-pointer rounded-md border border-ink bg-white px-4 text-[14px] font-semibold"
      onClick={() => navigator.clipboard.writeText(text).then(() => setDone(true), () => setDone(false))}>
      <span aria-live="polite">{done ? "Copied" : "Copy"}</span>
    </button>
  );
}
