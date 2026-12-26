import { readBody, respond } from "@/lib/route";
import { createExpense, requireHome } from "@/lib/store";
import { expenseInput } from "@/lib/validation";

type Context = { params: Promise<{ token: string }> };

export const POST = (request: Request, { params }: Context) =>
  respond(async () => {
    const home = await requireHome((await params).token);
    await createExpense(home, await readBody(request, expenseInput));
  });
