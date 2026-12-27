export const dynamic = "force-dynamic";

/** Lets iPhones open group links in the app. */
export function GET() {
  const team = process.env.APPLE_TEAM_ID?.trim();
  if (!team) return new Response("Not set up", { status: 404 });
  return Response.json({
    applinks: { details: [{ appIDs: [`${team}.app.vercel.hanchu`], components: [{ "/": "/h/*" }] }] },
  });
}
