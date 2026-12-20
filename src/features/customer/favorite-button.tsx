"use client";
import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { toggleFavorite } from "./actions";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";

export function FavoriteButton({ target, initial, className }: { target: { restaurant_id?: string; menu_item_id?: string }; initial: boolean; className?: string }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <button aria-pressed={on} aria-label={on ? "เอาออกจากรายการโปรด" : "เพิ่มในรายการโปรด"} disabled={pending}
      onClick={() => start(async () => { const next = !on; setOn(next); const r = await toggleFavorite(target, next); if (!r.ok) { setOn(!next); toast("error", r.error); } })}
      className={cn("grid h-10 w-10 place-items-center rounded-full bg-white shadow-card", className)}>
      <Heart className={cn("h-5 w-5", on ? "fill-danger text-danger" : "text-ink")} />
    </button>
  );
}
