"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/client";

/** Subscribes to row changes (RLS-filtered by Supabase Realtime) and refreshes server data */
export function RealtimeRefresh({ channel, subs }: { channel: string; subs: { table: string; filter?: string; event?: "INSERT" | "UPDATE" | "*" }[] }) {
  const router = useRouter();
  useEffect(() => {
    const sb = getBrowserClient();
    let t: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(t); t = setTimeout(() => router.refresh(), 250); };
    let ch = sb.channel(channel);
    for (const s of subs) {
      ch = ch.on("postgres_changes", { event: s.event ?? "*", schema: "public", table: s.table, ...(s.filter ? { filter: s.filter } : {}) }, refresh);
    }
    ch.subscribe();
    // fallback poll in case the realtime socket is blocked by the network
    const poll = setInterval(refresh, 20000);
    return () => { clearTimeout(t); clearInterval(poll); sb.removeChannel(ch); };
  }, [channel]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
