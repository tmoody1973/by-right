import { longDate, scenarioLabel } from "@/lib/format";

// On every screen: which scenario, how old the parcel data is, and that this is not a determination.
export default function SiteFooter({ scenario, mpropDownloaded }: { scenario: string; mpropDownloaded?: string }) {
  return (
    <footer className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line bg-white px-6 py-2.5 text-[13px] text-muted">
      <span>Scenario: {scenarioLabel(scenario).toLowerCase()}</span>
      <span>Parcel data: MPROP, {mpropDownloaded ? `downloaded ${longDate(mpropDownloaded)}` : "date loading"}</span>
      <span>An explainer, not an official zoning determination.</span>
      <a href="https://city.milwaukee.gov/zoningcode">City zoning code</a>
    </footer>
  );
}
