import { createHash } from "node:crypto";
import { HttpError } from "@/lib/http-error";
import { readBody, respond } from "@/lib/route";
import { createHome, useDaily } from "@/lib/store";
import { homeInput } from "@/lib/validation";

export const POST = (request: Request) =>
  respond(async () => {
    const input = await readBody(request, homeInput);
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const who = createHash("sha256").update(ip).digest("hex").slice(0, 32);
    if (!(await useDaily(`new-home:${who}`, 20))) {
      throw new HttpError(429, "Too many new groups today. Please try again tomorrow.");
    }
    return createHome(input);
  });
