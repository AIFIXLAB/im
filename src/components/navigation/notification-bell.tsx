"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";

/** Live unread counter (Supabase Realtime on notifications, RLS-filtered to the user) */
export function NotificationBell({ userId, initial, href, dark }: { userId: string; initial: number; href: string; dark?: boolean }) {
  const [count, setCount] = useState(initial);
  useEffect(() => {
    const sb = getBrowserClient();
    const ch = sb.channel(`notif-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () => setCount((c) => c + 1))
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [userId]);
  useEffect(() => setCount(initial), [initial]);
  return (
    <Link href={href} aria-label={`การแจ้งเตือน ${count} รายการ`} className={cn("relative grid h-10 w-10 place-items-center rounded-full", dark ? "text-white hover:bg-white/10" : "bg-white shadow-card hover:bg-surface")}>
      <Bell className="h-5 w-5" />
      {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-bold text-white">{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}
