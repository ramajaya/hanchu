import type { Metadata } from "next";
import { Start } from "@/components/start";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Page() {
  return <Start />;
}
