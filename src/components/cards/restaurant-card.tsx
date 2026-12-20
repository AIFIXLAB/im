import Image from "next/image";
import Link from "next/link";
import { Megaphone, Star, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { baht, km } from "@/lib/utils/format";
import { FOOD_PLACEHOLDER } from "@/features/customer/category-icons";

export interface FeedRestaurant {
  id: string; name: string; description: string | null; cover_url: string | null; rating_avg: number; rating_count: number;
  distance_km: number | null; is_open_now: boolean; delivery_fee: number | null; deliverable: boolean; has_promo: boolean;
  promo_title: string | null; is_sponsored: boolean; sponsored_title: string | null; prep_minutes: number; status: string;
}

export function RestaurantCard({ r, compact }: { r: FeedRestaurant; compact?: boolean }) {
  const closed = !r.is_open_now;
  return (
    <Link href={`/customer/restaurant/${r.id}`} className={`group flex gap-3 rounded-2xl border border-line bg-white p-2.5 shadow-card transition hover:border-brand/40 ${compact ? "w-64 shrink-0 flex-col" : ""}`}>
      <div className={`relative overflow-hidden rounded-xl bg-brand-light ${compact ? "h-32 w-full" : "h-24 w-24 shrink-0"}`}>
        <Image src={r.cover_url || FOOD_PLACEHOLDER} alt={r.name} fill sizes="256px" className={`object-contain p-1 ${closed ? "grayscale" : ""}`} />
        {closed && <span className="absolute inset-0 grid place-items-center bg-black/40 text-sm font-semibold text-white">{r.status === "temporarily_closed" ? "ปิดชั่วคราว" : "ปิดอยู่"}</span>}
      </div>
      <div className="min-w-0 flex-1 px-1">
        <div className="flex items-start gap-2">
          <h3 className="flex-1 truncate font-semibold text-ink">{r.name}</h3>
          {r.is_sponsored && <Badge tone="blue"><Megaphone className="h-3 w-3" />สนับสนุน</Badge>}
        </div>
        <p className="mt-0.5 flex items-center gap-1 text-sm text-ink-muted">
          <Star className="h-4 w-4 fill-warn text-warn" /><b className="text-ink">{Number(r.rating_avg).toFixed(1)}</b>({r.rating_count})
          {r.distance_km != null && <> · {km(r.distance_km)}</>}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <Badge tone={closed ? "gray" : "green"}>{closed ? "ปิด" : "เปิดอยู่"}</Badge>
          <Badge tone="yellow">{r.prep_minutes + 10}-{r.prep_minutes + 25} นาที</Badge>
          {r.delivery_fee != null && <Badge tone="gray">ค่าส่ง {baht(r.delivery_fee)}</Badge>}
          {r.has_promo && <Badge tone="red"><Tag className="h-3 w-3" />{r.promo_title}</Badge>}
          {!r.deliverable && <Badge tone="gray">นอกระยะส่ง</Badge>}
        </div>
      </div>
    </Link>
  );
}
