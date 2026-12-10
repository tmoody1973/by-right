// Find lots: reverse search from a housing type to the lots that pass the filters.
import { findLots, housingTypes } from "@/lib/queries";
import { respond } from "@/lib/respond";

const MAP_LIMIT = 30000; // more dots than this are not sent; the count and the zone table still cover every match

export const GET = (request: Request) =>
  respond(async ({ run }) => {
    const q = new URL(request.url).searchParams;
    const types = await housingTypes(run);
    const use = q.get("use") ?? "";
    if (!types.includes(use)) return { types, result: null };
    const min = Number(q.get("min"));
    const on = (name: string) => q.get(name) === "1";
    const found = await findLots(run, { use, vacant: on("vacant"), cityOwned: on("city"), forSale: on("sale"), minArea: Number.isFinite(min) && min > 0 ? Math.floor(min) : null });
    return { types, result: { ...found, points: found.points.slice(0, MAP_LIMIT), mapLimit: MAP_LIMIT } };
  });
