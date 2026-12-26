import { z } from "zod";
import { readBody, respond } from "@/lib/route";
import { deleteExpense, requireHome, updateExpense } from "@/lib/store";
import { expenseInput } from "@/lib/validation";

type Context = { params: Promise<{ token: string; id: string }> };

export const PUT = (request: Request, { params }: Context) =>
  respond(async () => {
    const { token, id } = await params;
    const home = await requireHome(token);
    const input = await readBody(request, expenseInput);
    await updateExpense(home, { ...input, id: z.uuid().parse(id) });
  });

export const DELETE = (_request: Request, { params }: Context) =>
  respond(async () => {
    const { token, id } = await params;
    await deleteExpense(await requireHome(token), z.uuid().parse(id));
  });
