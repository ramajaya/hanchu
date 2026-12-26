import type { Metadata } from "next";
import type { ReactNode } from "react";
import { HomeProvider } from "@/components/home-provider";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <HomeProvider key={token} token={token}>
      {children}
    </HomeProvider>
  );
}
