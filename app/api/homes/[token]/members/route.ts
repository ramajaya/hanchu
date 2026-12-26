import { readBody, respond } from "@/lib/route";
import { addMember, requireHome } from "@/lib/store";
import { memberInput } from "@/lib/validation";

type Context = { params: Promise<{ token: string }> };

export const POST = (request: Request, { params }: Context) =>
  respond(async () => {
    const home = await requireHome((await params).token);
    return addMember(home, (await readBody(request, memberInput)).name);
  });
