import { respond } from "@/lib/route";
import { getState, requireHome } from "@/lib/store";

type Context = { params: Promise<{ token: string }> };

export const GET = (_request: Request, { params }: Context) =>
  respond(async () => getState(await requireHome((await params).token)));
