import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Hanchu: share costs fairly",
  description: "Split expenses at home, on trips or in any group, see who owes whom, and settle up. No accounts needed.",
};

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={figtree.className}>
      <body className="bg-white text-ink antialiased">
        <div className="mx-auto min-h-dvh w-full max-w-md px-5">{children}</div>
      </body>
    </html>
  );
}
