import type { Metadata } from "next";
import FindScreen from "@/components/FindScreen";

export const metadata: Metadata = { title: "By Right: find lots by what is allowed" };

export default function FindPage() {
  return <FindScreen />;
}
