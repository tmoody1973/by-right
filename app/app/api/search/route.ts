import { searchLots } from "@/lib/queries";
import { respond } from "@/lib/respond";

export const GET = (request: Request) =>
  respond(({ run }) => searchLots(run, (new URL(request.url).searchParams.get("q") ?? "").slice(0, 80)));
