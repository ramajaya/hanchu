"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { NewGroup } from "@/components/new-group";
import { device } from "@/lib/client";

/** First visit: create a group. One group: open it. Several: choose one. */
export default function StartPage() {
  const router = useRouter();
  const [isNew, setIsNew] = useState(false);

  useEffect(() => {
    const groups = device.groups();
    if (groups.length === 0) setIsNew(true);
    else router.replace(groups.length === 1 ? `/h/${groups[0].token}` : "/groups");
  }, [router]);

  return isNew ? <NewGroup /> : <p className="py-10 text-soft">Opening Hanchu…</p>;
}
