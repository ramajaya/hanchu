import { readBody, respond } from "@/lib/route";
import { createPayment, requireHome } from "@/lib/store";
import { paymentInput } from "@/lib/validation";

type Context = { params: Promise<{ token: string }> };

export const POST = (request: Request, { params }: Context) =>
  respond(async () => {
    const home = await requireHome((await params).token);
    await createPayment(home, await readBody(request, paymentInput));
  });
