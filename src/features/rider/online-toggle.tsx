"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { runRpc } from "@/features/rpc/actions";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";

function getPosition(): Promise<GeolocationPosition | null> {
  return new Promise((res) => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition(res, () => res(null), { enableHighAccuracy: true, timeout: 8000 });
  });
}

/** Rider decides when to work — the system never forces jobs (spec 8.2 C). Shares GPS only while online. */
export function OnlineToggle({ online, testEnv }: { online: boolean; testEnv: boolean }) {
  const [on, setOn] = useState(online); const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  const watch = useRef<number | null>(null); const last = useRef(0);
  useEffect(() => setOn(online), [online]);
  useEffect(() => {
    if (!on || !navigator.geolocation) return;
    watch.current = navigator.geolocation.watchPosition((p) => {
      if (Date.now() - last.current < 15000) return;   // throttle: at most every 15s
      last.current = Date.now();
      runRpc("rider_update_location", { p_lat: p.coords.latitude, p_lng: p.coords.longitude, p_heading: p.coords.heading });
    }, () => {}, { enableHighAccuracy: true, maximumAge: 10000 });
    return () => { if (watch.current != null) navigator.geolocation.clearWatch(watch.current); };
  }, [on]);
  const toggle = () => start(async () => {
    const next = !on;
    const pos = next ? await getPosition() : null;
    if (next && !pos && !testEnv) { toast("error", "กรุณาอนุญาตการเข้าถึงตำแหน่งเพื่อรับงาน"); return; }
    const r = await runRpc("rider_set_online", { p_online: next, p_lat: pos?.coords.latitude ?? null, p_lng: pos?.coords.longitude ?? null }, "/rider");
    if (!r.ok) { toast("error", r.error); return; }
    setOn(next); toast("success", next ? (pos ? "ออนไลน์แล้ว พร้อมรับงาน" : "ออนไลน์ (ใช้ตำแหน่งจำลองของบัญชีทดสอบ)") : "ออฟไลน์แล้ว"); router.refresh();
  });
  return (
    <button role="switch" aria-checked={on} disabled={pending} onClick={toggle}
      className={cn("flex items-center gap-2 rounded-full py-1 pl-3 pr-1 text-sm font-semibold text-white transition disabled:opacity-60", on ? "bg-success" : "bg-ink-soft")}>
      {pending ? "..." : on ? "ออนไลน์" : "ออฟไลน์"}<span className={cn("h-6 w-6 rounded-full bg-white transition", on ? "" : "opacity-80")} />
    </button>
  );
}
