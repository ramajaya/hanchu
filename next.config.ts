import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // The home link is a secret, so never leak it in a Referer header.
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        source: "/h/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      // The screens inside the iPhone and Android apps call the API from these addresses.
      ...["capacitor://localhost", "https://localhost"].map((origin) => ({
        source: "/api/:path*",
        has: [{ type: "header" as const, key: "origin", value: origin }],
        headers: [
          { key: "Access-Control-Allow-Origin", value: origin },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, PUT, DELETE" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type" },
          { key: "Access-Control-Max-Age", value: "7200" },
          { key: "Vary", value: "Origin" },
        ],
      })),
    ];
  },
};

export default config;
