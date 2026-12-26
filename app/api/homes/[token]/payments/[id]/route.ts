import { z } from "zod";
import { respond } from "@/lib/route";
import { deletePayment, requireHome } from "@/lib/store";

type Context = { params: Promise<{ token: string; id: string }> };

export const DELETE = (_request: Request, { params }: Context) =>
  respond(async () => {
    const { token, id } = await params;
    await deletePayment(await requireHome(token), z.uuid().parse(id));
  });
