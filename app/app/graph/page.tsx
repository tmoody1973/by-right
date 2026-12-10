import type { Metadata } from "next";
import GraphScreen from "@/components/GraphScreen";

export const metadata: Metadata = { title: "By Right: the graph behind the answers" };

export default function GraphPage() {
  return <GraphScreen />;
}
