import { ZodError, type ZodType, type output } from "zod";
import { HttpError } from "./http-error";

/** Runs a route and turns errors into short messages the screens can show. */
export async function respond(run: () => Promise<unknown>): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json((await run()) ?? { ok: true }, { headers });
  } catch (error) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status, headers });
    }
    if (error instanceof ZodError) {
      const message = error.issues[0]?.message ?? "Please check the form.";
      return Response.json({ error: message }, { status: 400, headers });
    }
    console.error(error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500, headers });
  }
}

export async function readBody<T extends ZodType>(request: Request, schema: T): Promise<output<T>> {
  const body = await request.json().catch(() => {
    throw new HttpError(400, "Please check the form.");
  });
  return schema.parse(body);
}
