import type { Metadata } from "next";
import { Suspense } from "react";
import AskScreen from "@/components/AskScreen";

export const metadata: Metadata = { title: "By Right: ask in plain words" };

export default function AskPage() {
  return <Suspense><AskScreen /></Suspense>;
}
