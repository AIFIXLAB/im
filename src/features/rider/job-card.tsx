import { MapPin, Store } from "lucide-react";
import { RpcButton } from "@/components/common/rpc-button";
import { baht, km } from "@/lib/utils/format";

export interface Job { order_id: string; order_no: string; restaurant_name: string; restaurant_address: string; distance_to_restaurant_km: number;
  delivery_distance_km: number; rider_fee: number; estimated_minutes: number; note: string | null; dropoff_area: string }

/** First tap wins — acceptance is an atomic DB claim (spec 8.2 D) */
export function JobCard({ j }: { j: Job }) {
  return (
    <div className="rounded-2xl border-2 border-brand/20 bg-white p-4 shadow-card">
      <div className="flex items-center justify-between"><p className="text-sm font-semibold text-brand">งานใหม่ · ใกล้คุณ</p><p className="text-2xl font-bold text-brand">{baht(j.rider_fee)}</p></div>
      <div className="mt-2 space-y-1.5 text-sm">
        <p className="flex gap-2"><Store className="h-4 w-4 shrink-0 text-brand" /><span><b>{j.restaurant_name}</b> ({km(j.distance_to_restaurant_km)})<span className="block text-xs text-ink-muted">{j.restaurant_address}</span></span></p>
        <p className="flex gap-2"><MapPin className="h-4 w-4 shrink-0 text-danger" /><span>ส่งที่ {j.dropoff_area || "ลูกค้า"} ({km(j.delivery_distance_km)})</span></p>
        <p className="text-xs text-ink-muted">ประมาณ {j.estimated_minutes} นาที · ค่ารอบเต็ม ไม่ถูกหัก{j.note && ` · หมายเหตุ: ${j.note}`}</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <RpcButton fn="rider_decline_job" args={{ p_order: j.order_id }} variant="outline" revalidate="/rider">ข้าม</RpcButton>
        <RpcButton fn="rider_accept_job" args={{ p_order: j.order_id }} success="รับงานแล้ว ไปที่ร้านได้เลย" redirectTo={`/rider/delivery/${j.order_id}`} revalidate="/rider">รับงาน</RpcButton>
      </div>
    </div>
  );
}
