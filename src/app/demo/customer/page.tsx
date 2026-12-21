"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { MapPin, Search, Star } from "lucide-react";
import seed from "@/demo/seed-data.json";
import { useDemo, useAct } from "@/demo/store";
import { ACTIVE, canOrder, distanceKm, riderFee } from "@/demo/engine";
import { CustomerTabs } from "@/demo/ui/customer-nav";
import { DStatus, NoticeList, useAddress } from "@/demo/ui/parts";
import { CATEGORY_IMAGE } from "@/features/customer/category-icons";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/states";
import { baht, km } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export default function DemoCustomerHome() {
  const { s } = useDemo();
  const act = useAct();
  const [q, setQ] = useState(""); const [cat, setCat] = useState<string | null>(null); const [openOnly, setOpenOnly] = useState(false);
  const addr = useAddress(s);
  const list = s.restaurants.filter((r) => r.verification === "approved")
    .map((r) => ({ r, km: distanceKm(addr.lat, addr.lng, r.lat, r.lng), open: canOrder(s, r) }))
    .filter(({ r, open }) => (!cat || r.categories.includes(cat)) && (!openOnly || open)
      && (!q || r.name.includes(q) || r.items.some((m) => m.name.includes(q))))
    .sort((a, b) => Number(b.open) - Number(a.open) || a.km - b.km);
  const active = s.orders.filter((o) => ACTIVE.includes(o.status));
  return (
    <div className="pb-20">
      <div className="flex items-center gap-2">
        <MapPin className="h-5 w-5 text-brand" />
        <select aria-label="ที่อยู่จัดส่ง" value={s.selectedAddressId} onChange={(e) => act((d) => { d.selectedAddressId = e.target.value; })} className="flex-1 truncate bg-transparent font-semibold">
          {s.addresses.map((a) => <option key={a.id} value={a.id}>จัดส่งไป: {a.label} — {a.line}</option>)}
        </select>
      </div>
      <label className="mt-3 flex h-12 items-center gap-2 rounded-xl border border-line bg-white px-4 shadow-card">
        <Search className="h-5 w-5 text-ink-soft" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาร้านหรือเมนู เช่น ข้าวผัด" className="flex-1 bg-transparent outline-none" />
      </label>
      {active.map((o) => (
        <Link key={o.id} href={`/demo/customer/orders/${o.id}`} className={cn("mt-3 flex items-center gap-2 rounded-2xl p-3 text-white shadow-float", o.status.startsWith("AWAITING") ? "bg-danger" : "bg-brand")}>
          <span className="flex-1 text-sm"><b>#{o.no}</b> · {s.restaurants.find((r) => r.id === o.restaurantId)?.name}<br />{o.status.startsWith("AWAITING") ? "แตะเพื่อสแกน QR ชำระเงิน" : "แตะเพื่อติดตามสถานะ"}</span><DStatus status={o.status} />
        </Link>
      ))}
      <div className="mt-3"><NoticeList role="customer" targetId={s.actingCustomerId} /></div>
      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto">
        <button onClick={() => setCat(null)} className={cn("flex w-[70px] shrink-0 flex-col items-center justify-center rounded-2xl bg-white p-2 text-[11px] shadow-card", !cat && "ring-2 ring-brand")}><span className="grid h-10 w-10 place-items-center rounded-full bg-brand-light text-sm font-bold text-brand">ALL</span>ทั้งหมด</button>
        {Object.entries(seed.categories).map(([k, v]) => (
          <button key={k} onClick={() => setCat(cat === k ? null : k)} className={cn("flex w-[70px] shrink-0 flex-col items-center rounded-2xl bg-white p-2 text-[11px] shadow-card", cat === k && "ring-2 ring-brand")}>
            <Image src={CATEGORY_IMAGE[k]} alt="" width={40} height={40} className="h-10 w-10 object-contain" /><span className="line-clamp-1">{v.replace("อาหาร", "") || v}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between"><h2 className="text-lg font-bold">ร้านใกล้คุณ</h2>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} className="accent-[#FF5A00]" />เปิดอยู่</label></div>
      <div className="mt-2 space-y-3">
        {!list.length && <EmptyState title="ไม่พบร้าน" description="ลองเปลี่ยนคำค้นหาหรือหมวดหมู่" />}
        {list.map(({ r, km: d, open }) => {
          let fee: number | null = null; try { fee = riderFee(s, d); } catch { fee = null; }
          return (
            <Link key={r.id} href={`/demo/customer/restaurant/${r.id}`} className="flex gap-3 rounded-2xl border border-line bg-white p-2.5 shadow-card">
              <div className="relative h-24 w-24 shrink-0 rounded-xl bg-brand-light"><Image src={r.cover} alt="" fill sizes="96px" className={cn("object-contain p-1", !open && "grayscale")} /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{r.name}</p>
                <p className="flex items-center gap-1 text-sm text-ink-muted"><Star className="h-4 w-4 fill-warn text-warn" /><b className="text-ink">{r.rating}</b> ({r.ratingCount}) · {km(d)}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Badge tone={open ? "green" : "gray"}>{open ? "เปิดอยู่" : r.sub.status === "expired" ? "ปิดชั่วคราว" : "ปิด"}</Badge>
                  {fee != null && <Badge>ค่าส่ง {baht(fee)}</Badge>}
                  {r.id === "r1" && <Badge tone="red">ลด 20 เมื่อครบ 200</Badge>}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
      <CustomerTabs />
    </div>
  );
}
