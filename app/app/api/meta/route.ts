import { scenarios, sources } from "@/lib/queries";
import { respond } from "@/lib/respond";

export const GET = () => respond(async ({ run }) => ({ scenarios: await scenarios(run), sources: await sources(run) }));
