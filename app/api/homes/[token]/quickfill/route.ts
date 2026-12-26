import { HttpError } from "@/lib/http-error";
import { quickFill } from "@/lib/quickfill";
import { readBody, respond } from "@/lib/route";
import { getMembers, requireHome, useDaily } from "@/lib/store";
import { quickFillInput } from "@/lib/validation";

export const maxDuration = 60;

type Context = { params: Promise<{ token: string }> };

const limit = (name: string, fallback: number) => Number(process.env[name]) || fallback;

export const POST = (request: Request, { params }: Context) =>
  respond(async () => {
    const home = await requireHome((await params).token);
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new HttpError(503, "Quick fill is switched off. Please fill it in below.");
    }
    const input = await readBody(request, quickFillInput);
    const allowed =
      (await useDaily(`ai:${home.id}`, limit("AI_DAILY_LIMIT_PER_HOME", 30))) &&
      (await useDaily("ai:total", limit("AI_DAILY_LIMIT_TOTAL", 200)));
    if (!allowed) {
      throw new HttpError(429, "Quick fill has reached today's limit. Please fill it in below.");
    }
    return quickFill(input, await getMembers(home.id), home.kind);
  });
