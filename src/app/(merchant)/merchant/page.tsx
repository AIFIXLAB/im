import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, BarChart3, ChefHat, ClipboardList, Crown, Package, Settings, ShoppingBag, Star, Tag, Users, UtensilsCrossed, XCircle } from "lucide-react";
import { getMerchant } from "@/features/merchant/context";
import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RpcButton } from "@/components/common/rpc-button";
import { RealtimeRefresh } from "@/features/orders/realtime-refresh";
import { FOOD_PLACEHOLDER } from "@/features/customer/category-icons";
import { baht, dateOnly, daysLeft } from "@/lib/utils/format";

export const metadata = { title: "แดชบอร์ดร้านค้า" };

export default async function MerchantDashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { denied } = await searchParams;
  const { restaurant: r, subscription: sub, perms } = await getMerchant();
  const supabase = await createClient();
  const [{ data: stats }, { data: canOpen }] = await Promise.all([
    supabase.rpc("merchant_stats", { p_restaurant: r.id, p_days: 1 }),
    supabase.rpc("subscription_valid", { p_restaurant: r.id }),
  ]);
  const s = (stats ?? {}) as { sales: number; orders: number; new: number; preparing: number; ready: number; completed: number; cancelled: number; top_items: { name: string; qty: number; total: number }[] };
  const subEnd = sub?.status === "trial" ? sub.trial_end : sub?.current_period_end;
  const subLabel = { trial: "ทดลองใช้งาน", active: "สมาชิก", expired: "หมดอายุ", cancelled: "ยกเลิก" }[sub?.status ?? "expired"];
  const isOpen = r.status === "open";
  const tiles = [
    { href: "/merchant/menu", label: "จัดการเมนู", icon: UtensilsCrossed }, { href: "/merchant/promotions", label: "โปรโมชั่น", icon: Tag },
    { href: "/merchant/reports", label: "รายงาน", icon: BarChart3 }, { href: "/merchant/subscription", label: "สมาชิก", icon: Crown },
    { href: "/merchant/staff", label: "พนักงาน", icon: Users }, { href: "/merchant/settings", label: "ตั้งค่าร้าน", icon: Settings },
  ];
  return (
    <div className="space-y-4">
      <RealtimeRefresh channel={`m-dash-${r.id}`} subs={[{ table: "orders", filter: `restaurant_id=eq.${r.id}` }]} />
      {denied && <p className="rounded-xl bg-danger-light p-3 text-sm text-danger">บัญชีของคุณไม่มีสิทธิ์ใช้งานหน้านั้น</p>}
      {sub?.status === "expired" && (
        <div className="flex items-center gap-3 rounded-2xl bg-danger-light p-4 text-sm text-danger">
          <AlertTriangle className="h-6 w-6 shrink-0" /><p className="flex-1">สมาชิกหมดอายุ ร้านถูกปิดชั่วคราวและไม่รับออเดอร์ใหม่ ข้อมูลร้าน เมนู และรีวิวยังอยู่ครบ</p>
          <Link href="/merchant/subscription" className="rounded-lg bg-danger px-3 py-2 font-medium text-white">ต่ออายุ</Link>
        </div>
      )}
      <Card><CardBody className="flex items-center gap-4">
        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-brand-light"><Image src={r.cover_url || FOOD_PLACEHOLDER} alt="" fill sizes="64px" className="object-contain p-1" /></div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">{r.name}</h1>
          <p className="text-sm text-ink-muted">{r.address_line}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge tone={isOpen ? "green" : r.status === "temporarily_closed" ? "gray" : "red"}>{isOpen ? "เปิดร้าน" : r.status === "temporarily_closed" ? "ปิดชั่วคราว" : "ปิดร้าน"}</Badge>
            <Badge tone={sub?.status === "expired" ? "gray" : sub?.status === "trial" ? "yellow" : "blue"}><Crown className="h-3 w-3" />{subLabel}{subEnd && ` · ถึง ${dateOnly(subEnd)}`}</Badge>
            <Badge tone="yellow"><Star className="h-3 w-3" />{Number(r.rating_avg).toFixed(1)} ({r.rating_count})</Badge>
          </div>
        </div>
        {perms.includes("accept_orders") && (
          <RpcButton fn="merchant_set_open" args={{ p_restaurant: r.id, p_open: !isOpen }} variant={isOpen ? "outline" : "success"}
            disabled={!isOpen && !canOpen} success={isOpen ? "ปิดร้านแล้ว" : "เปิดร้านแล้ว"} revalidate="/merchant">{isOpen ? "ปิดร้าน" : "เปิดร้าน"}</RpcButton>
        )}
      </CardBody></Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="ยอดขายวันนี้" value={baht(s.sales)} icon={<ShoppingBag className="h-4 w-4" />} hint="เฉพาะออเดอร์ที่ส่งสำเร็จ (ไม่มีการหัก GP)" />
        <StatCard label="ออเดอร์วันนี้" value={s.orders ?? 0} icon={<ClipboardList className="h-4 w-4" />} tone="blue" />
        <StatCard label="เสร็จแล้ว" value={s.completed ?? 0} icon={<Package className="h-4 w-4" />} tone="green" />
        <StatCard label="ยกเลิก" value={s.cancelled ?? 0} icon={<XCircle className="h-4 w-4" />} tone="red" />
      </div>

      <Card>
        <CardHeader title="ออเดอร์ตอนนี้" action={<Link href="/merchant/orders" className="text-sm text-brand">ดูทั้งหมด</Link>} />
        <CardBody className="grid grid-cols-3 gap-2 text-center">
          {[["ออเดอร์ใหม่", s.new, "bg-brand text-white", "new"], ["กำลังเตรียม", s.preparing, "bg-info-light text-info", "preparing"], ["พร้อมรับ/รอไรเดอร์", s.ready, "bg-success-light text-success", "ready"]].map(([l, v, c, tab]) => (
            <Link key={l as string} href={`/merchant/orders?tab=${tab}`} className={`rounded-xl p-3 ${c}`}><p className="text-2xl font-bold">{v as number}</p><p className="text-xs">{l as string}</p></Link>
          ))}
        </CardBody>
      </Card>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {tiles.map((t) => <Link key={t.href} href={t.href} className="flex flex-col items-center gap-1.5 rounded-2xl bg-white p-3 text-center text-sm shadow-card hover:ring-2 hover:ring-brand/20"><t.icon className="h-6 w-6 text-brand" />{t.label}</Link>)}
      </div>

      <Card>
        <CardHeader title="เมนูขายดีวันนี้" />
        <CardBody>
          {!s.top_items?.length ? <p className="text-sm text-ink-muted">ยังไม่มียอดขายวันนี้</p> : (
            <ol className="space-y-2">{s.top_items.map((t, i) => (
              <li key={t.name} className="flex items-center gap-3 text-sm"><span className="grid h-6 w-6 place-items-center rounded-full bg-brand-light text-xs font-bold text-brand">{i + 1}</span>
                <span className="flex-1">{t.name}</span><span className="text-ink-muted">{t.qty} จาน</span><b>{baht(t.total)}</b></li>))}</ol>
          )}
        </CardBody>
      </Card>
      {sub?.status === "trial" && <p className="text-center text-sm text-ink-muted">ทดลองใช้ฟรีเหลืออีก {daysLeft(sub.trial_end)} วัน · <ChefHat className="inline h-4 w-4" /> ไม่มี GP ทุกออเดอร์</p>}
    </div>
  );
}
