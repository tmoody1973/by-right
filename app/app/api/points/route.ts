import type { Handle } from "@/lib/db";
import { lotPoints, scenarios } from "@/lib/queries";
import { respond } from "@/lib/respond";

// Every lot's position is the same for every visitor, so it is read once per opened store.
const cache = new WeakMap<Handle, Map<string, ReturnType<typeof lotPoints>>>();

export const GET = (request: Request) =>
  respond(async (handle) => {
    const scenario = new URL(request.url).searchParams.get("scenario") ?? "current";
    if (!(await scenarios(handle.run)).includes(scenario)) return null;
    const perStore = cache.get(handle) ?? new Map();
    cache.set(handle, perStore);
    if (!perStore.has(scenario)) perStore.set(scenario, lotPoints(handle.run, scenario));
    return perStore.get(scenario);
  });
