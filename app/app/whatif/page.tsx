import type { Metadata } from "next";
import WhatIfScreen from "@/components/WhatIfScreen";

export const metadata: Metadata = { title: "By Right: what one edit changes" };

export default function WhatIfPage() {
  return <WhatIfScreen />;
}
