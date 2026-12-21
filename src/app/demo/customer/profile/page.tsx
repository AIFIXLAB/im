"use client";
import Link from "next/link";
import { useState } from "react";
import { Bell, ShoppingBag, UserRound } from "lucide-react";
import { useAct, useDemo } from "@/demo/store";
import { actions, customerStats } from "@/demo/engine";
import { CustomerTabs } from "@/demo/ui/customer-nav";
import { DStatus, time } from "@/demo/ui/parts";
import { StatCard } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { baht, dateOnly } from "@/lib/utils/format";

export default function DemoCustomerProfile() {
  const { s } = useDemo(); const act = useAct();
  const c = s.customers.find((x) => x.id === s.actingCustomerId)!;
  const st = customerStats(s, c.id);
  const fav = s.restaurants.find((r) => r.id === st.favoriteRestaurantId)?.name;
  const [name, setName] = useState(c.name); const [phone, setPhone] = useState(c.phone);
  return (
    <div className="space-y-3 pb-24">
      <select aria-label="เลือกลูกค้า" value={c.id} onChange={(e) => { const id = e.target.value; act((d) => { d.actingCustomerId = id; }); const n = s.customers.find((x) => x.id === id)!; setName(n.name); setPhone(n.phone); }}
        className="h-10 w-full rounded-xl border border-line bg-white px-3 font-semibold">
        {s.customers.map((x) => <option key={x.id} value={x.id}>เข้าสู่ระบบเป็น: {x.name}</option>)}
      </select>
      <Card><CardBody className="flex items-center gap-3">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-light text-brand"><UserRound className="h-7 w-7" /></span>
        <div className="flex-1"><p className="text-lg font-bold">{c.name}</p><p className="text-sm text-ink-muted">{c.phone} · {c.email}</p><p className="text-xs text-ink-muted">สมาชิกตั้งแต่ {dateOnly(new Date(c.joinedAt))}</p></div>
      </CardBody></Card>
      <div className="grid grid-cols-3 gap-2">
        <StatCard label="สั่งสำเร็จ" value={`${st.orders} ครั้ง`} tone="green" />
        <StatCard label="ยอดสั่งรวม" value={baht(st.spent)} tone="blue" />
        <StatCard label="ล่าสุด" value={st.lastAt ? dateOnly(new Date(st.lastAt)) : "-"} />
      </div>
      {fav && <p className="text-sm">ร้านที่สั่งบ่อย: <b>{fav}</b></p>}
      <Card><CardHeader title={<span className="flex items-center gap-2"><Bell className="h-5 w-5 text-brand" />ข่าวสารและโปรโมชัน</span>} /><CardBody>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-[#FF5A00]" checked={c.marketingConsent}
          onChange={(e) => act((d) => actions.setMarketingConsent(d, e.target.checked), e.target.checked ? "ยินยอมรับข่าวสารแล้ว" : "ยกเลิกรับข่าวสารแล้ว")} />
          <span>ยินยอมรับโปรโมชันและข่าวสารจาก IM<span className="block text-xs text-ink-muted">ยกเลิกได้ทุกเมื่อ · ไม่กระทบการสั่งอาหาร</span></span></label>
      </CardBody></Card>
      <Card><CardHeader title="ข้อมูลส่วนตัว" /><CardBody className="space-y-2">
        <label className="block text-sm">ชื่อ<Input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="block text-sm">เบอร์โทร<Input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <Button block onClick={() => act((d) => actions.updateCustomer(d, { name, phone }), "บันทึกแล้ว")}>บันทึก</Button>
      </CardBody></Card>
      <Card><CardHeader title={<span className="flex items-center gap-2"><ShoppingBag className="h-5 w-5 text-brand" />รายการสั่งทั้งหมด ({st.list.length})</span>}
        subtitle={c.past.orders > 0 ? `ไม่รวมประวัติก่อนหน้า ${c.past.orders} ครั้ง (ข้อมูลจำลอง)` : undefined} /><CardBody>
        <ul className="divide-y divide-line text-sm">{st.list.map((o) => (
          <li key={o.id}><Link href={`/demo/customer/orders/${o.id}`} className="flex items-center gap-2 py-2"><span className="flex-1"><b>{s.restaurants.find((r) => r.id === o.restaurantId)?.name}</b>
            <span className="block text-xs text-ink-muted">#{o.no} · {time(o.placedAt)} · {o.lines.reduce((t, l) => t + l.qty, 0)} รายการ</span></span>
            <span className="text-right"><b>{baht(o.foodAmount + o.deliveryAmount)}</b><span className="block"><DStatus status={o.status} /></span></span></Link></li>))}
          {!st.list.length && <li className="py-2 text-ink-muted">ยังไม่มีออเดอร์ในรอบนี้</li>}</ul>
      </CardBody></Card>
      <CustomerTabs />
    </div>
  );
}
