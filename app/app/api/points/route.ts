import { oncePerStore } from "@/lib/db";
import { lotPoints, scenarios } from "@/lib/queries";
import { respond } from "@/lib/respond";

export const GET = (request: Request) =>
  respond(async (handle) => {
    const scenario = new URL(request.url).searchParams.get("scenario") ?? "current";
    if (!(await scenarios(handle.run)).includes(scenario)) return null;
    return oncePerStore(handle, `points:${scenario}`, () => lotPoints(handle.run, scenario));
  });
