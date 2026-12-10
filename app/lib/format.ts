// Display helpers shared by the screen. No values are made up here: only formatting.
export const SCENARIO_LABEL: Record<string, string> = { current: "Current law", proposed: "Proposed", draft: "Draft" };
export const scenarioLabel = (s: string) => SCENARIO_LABEL[s] ?? s;

export const taxkeyDashed = (k: string) => `${k.slice(0, 3)}-${k.slice(3, 7)}-${k.slice(7)}`;
export const sf = (n: number) => `${n.toLocaleString("en-US")} sf`;

// Row labels for table 295-505-2, worded from the checked sheet's metric names.
export const METRIC_LABEL: Record<string, string> = {
  min_lot_area_detached_sf: "Minimum lot area, detached",
  min_lot_area_attached_sf: "Minimum lot area, attached",
  min_lot_area_per_unit_sf: "Minimum lot area per dwelling unit",
  min_lot_width_detached_ft: "Minimum lot width, detached",
  min_lot_width_attached_ft: "Minimum lot width, attached",
  height_min_ft: "Height, minimum",
  height_max_ft: "Height, maximum",
};
export const CLASS_LABEL = { 1: "Single-family", 2: "Two-family", 3: "Multi-family" } as const;
export const CLASS_COLOR = { 1: "#A9B1B9", 2: "#6C9FE6", 3: "#1B58B8" } as const;
export const CONDITIONS_ONLY_COLOR = "#7A5CA8"; // zones with checked rules where no housing type is permitted outright
export const ALLOW_COLOR = "#1B58B8"; // lots that match a search
export const CHANGED_COLOR = "#D9730D"; // lots a draft edit affects
export const UNCHANGED_COLOR = "#C9CED3";
export const NOT_LOADED_COLOR = "#CDB892"; // lots in zones whose rules this explainer has not loaded
export const dollars = (n: number) => `$${n.toLocaleString("en-US")}`;

export function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}
