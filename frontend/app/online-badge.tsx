"use client";
import Link from "next/link";
import { useOnline } from "@/lib/use-online";

// Top bar: "● 3 online", live. Click to see who on /users.
export function OnlineBadge() {
  const online = useOnline();
  return (
    <Link href="/users" className="online-badge" title={online?.users.map((u) => u.name).join(", ") || "Nobody online"}>
      <span className={`dot ${online && online.count > 0 ? "on" : ""}`} />
      {online === null ? "..." : `${online.count} online`}
    </Link>
  );
}
