"use client";
// The standard footer for pages that hold no other data request: it asks for the MPROP download date itself.
import { useEffect, useState } from "react";
import SiteFooter from "./SiteFooter";

export default function MetaFooter({ scenario }: { scenario: string }) {
  const [downloaded, setDownloaded] = useState<string | undefined>();
  useEffect(() => {
    fetch("/api/meta").then((r) => (r.ok ? r.json() : null)).then((m) => setDownloaded(m?.sources?.mprop?.downloaded)).catch(() => undefined);
  }, []);
  return <SiteFooter scenario={scenario} mpropDownloaded={downloaded} />;
}
