import { rulePath } from "@/lib/queries";
import { respond } from "@/lib/respond";

export const GET = (request: Request) =>
  respond(({ run }) => {
    const q = new URL(request.url).searchParams;
    return rulePath(run, q.get("taxkey") ?? "", q.get("scenario") ?? "current");
  });
