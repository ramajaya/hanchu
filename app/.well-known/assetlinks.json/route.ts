export const dynamic = "force-dynamic";

/** Lets Android open group links in the app. Uses the signing fingerprints from Play Console. */
export function GET() {
  const fingerprints = (process.env.ANDROID_CERT_SHA256 ?? "").split(",").map((f) => f.trim()).filter(Boolean);
  if (!fingerprints.length) return new Response("Not set up", { status: 404 });
  return Response.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: { namespace: "android_app", package_name: "app.vercel.hanchu", sha256_cert_fingerprints: fingerprints },
    },
  ]);
}
