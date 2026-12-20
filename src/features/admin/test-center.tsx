"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Play, RotateCcw } from "lucide-react";
import { runRpc } from "@/features/rpc/actions";
import { createTestAccount } from "./test-actions";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

type O = { id: string; label: string; status: string; rider: string | null };
type Props = { orders: O[]; riders: { id: string; name: string; online: boolean }[]; restaurants: { id: string; name: string; status: string; sub: string }[]; customers: { id: string; name: string }[] };

export function TestCenter({ orders, riders, restaurants, customers }: Props) {
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  const [order, setOrder] = useState(orders[0]?.id ?? ""); const [rider, setRider] = useState(riders[0]?.id ?? "");
  const [rest, setRest] = useState(restaurants[0]?.id ?? ""); const [cust, setCust] = useState(customers[0]?.id ?? "");
  const [acc, setAcc] = useState<{ role: "customer" | "merchant" | "rider"; name: string }>({ role: "customer", name: "" });
  const [created, setCreated] = useState<{ email: string; password: string; needsConfirmation: boolean } | null>(null);
  const [menu, setMenu] = useState({ name: "", price: "" }); const [newRest, setNewRest] = useState("");
  const [travel, setTravel] = useState(false); const stop = useRef(false);
  const o = orders.find((x) => x.id === order);

  const call = (fn: string, args: Record<string, unknown>, ok: string) => start(async () => {
    const r = await runRpc(fn, args); if (!r.ok) toast("error", r.error); else { toast("success", ok); router.refresh(); }
  });
  const autoTravel = async () => {
    if (!o) return; setTravel(true); stop.current = false;
    for (let p = 0; p <= 10 && !stop.current; p++) { await runRpc("test_simulate_travel", { p_order: o.id, p_progress: p / 10 }); await new Promise((r) => setTimeout(r, 1500)); }
    setTravel(false); router.refresh();
  };
  const box = (n: number, title: string, children: React.ReactNode) => (
    <Card><CardHeader title={<span><span className="mr-2 inline-grid h-6 w-6 place-items-center rounded-full bg-brand text-xs text-white">{n}</span>{title}</span>} /><CardBody className="space-y-2">{children}</CardBody></Card>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
      {box(1, "สร้างบัญชีทดสอบ", <>
        <div className="flex gap-2"><Select value={acc.role} onChange={(e) => setAcc({ ...acc, role: e.target.value as typeof acc.role })}><option value="customer">ลูกค้า</option><option value="merchant">ร้านค้า (+ร้านจำลอง)</option><option value="rider">ไรเดอร์ (อนุมัติแล้ว)</option></Select>
          <Input placeholder="ชื่อ (ไม่บังคับ)" value={acc.name} onChange={(e) => setAcc({ ...acc, name: e.target.value })} /></div>
        <Button block loading={pending} onClick={() => start(async () => { const r = await createTestAccount(acc.role, acc.name); if (!r.ok) toast("error", r.error); else { setCreated(r); toast("success", "สร้างบัญชีทดสอบแล้ว"); router.refresh(); } })}>สร้างบัญชี</Button>
        {created && <div className="rounded-xl bg-warn-light p-3 text-sm"><p>อีเมล: <b>{created.email}</b></p><p>รหัสผ่าน (แสดงครั้งเดียว): <code className="font-bold">{created.password}</code>
          <button aria-label="คัดลอก" className="ml-2" onClick={() => navigator.clipboard.writeText(`${created.email} ${created.password}`)}><Copy className="inline h-4 w-4" /></button></p>
          {created.needsConfirmation && <p className="text-danger">โปรเจกต์ยังเปิด Confirm email อยู่ — ปิดใน Supabase (Test) ก่อนจึงเข้าสู่ระบบได้</p>}</div>}
      </>)}
      {box(2, "สร้างร้านจำลอง", <>
        <Select value={cust} onChange={(e) => setCust(e.target.value)}>{customers.map((c) => <option key={c.id} value={c.id}>เจ้าของ: {c.name}</option>)}</Select>
        <div className="flex gap-2"><Input placeholder="ชื่อร้าน" value={newRest} onChange={(e) => setNewRest(e.target.value)} />
          <Button loading={pending} disabled={!newRest.trim() || !cust} onClick={() => call("test_create_restaurant", { p_owner: cust, p_name: newRest, p_items: 6 }, "สร้างร้านพร้อมเมนู 6 รายการแล้ว")}>สร้าง</Button></div>
      </>)}
      {box(3, "สร้างเมนู", <>
        <Select value={rest} onChange={(e) => setRest(e.target.value)}>{restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>
        <div className="flex gap-2"><Input placeholder="ชื่อเมนู" value={menu.name} onChange={(e) => setMenu({ ...menu, name: e.target.value })} /><Input className="w-24" type="number" placeholder="ราคา" value={menu.price} onChange={(e) => setMenu({ ...menu, price: e.target.value })} />
          <Button loading={pending} disabled={!menu.name || !menu.price} onClick={() => call("test_create_menu_item", { p_restaurant: rest, p_name: menu.name, p_price: Number(menu.price) }, "เพิ่มเมนูแล้ว")}>เพิ่ม</Button></div>
      </>)}
      {box(4, "ไรเดอร์จำลอง / 7 เปลี่ยนสถานะไรเดอร์", <>
        <Select value={rider} onChange={(e) => setRider(e.target.value)}>{riders.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.online ? "ออนไลน์" : "ออฟไลน์"}</option>)}</Select>
        <div className="grid grid-cols-2 gap-2"><Button variant="success" loading={pending} onClick={() => call("test_set_rider_online", { p_rider: rider, p_online: true }, "ไรเดอร์ออนไลน์")}>ออนไลน์</Button>
          <Button variant="outline" loading={pending} onClick={() => call("test_set_rider_online", { p_rider: rider, p_online: false }, "ไรเดอร์ออฟไลน์")}>ออฟไลน์</Button></div>
        <p className="text-xs text-ink-muted">ออนไลน์ {riders.filter((r) => r.online).length}/{riders.length} คน · สร้างไรเดอร์ใหม่ได้ที่ข้อ 1</p>
      </>)}
      {box(5, "สร้างออเดอร์จำลอง / 12 การชำระเงิน", <>
        <Select value={cust} onChange={(e) => setCust(e.target.value)}>{customers.map((c) => <option key={c.id} value={c.id}>ลูกค้า: {c.name}</option>)}</Select>
        <Select value={rest} onChange={(e) => setRest(e.target.value)}>{restaurants.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.status}/{r.sub})</option>)}</Select>
        <div className="grid grid-cols-3 gap-2">{(["paid", "pending", "failed"] as const).map((x) => <Button key={x} size="sm" variant={x === "paid" ? "primary" : "outline"} loading={pending}
          onClick={() => call("test_create_order", { p_customer: cust, p_restaurant: rest, p_items: null, p_outcome: x }, `สร้างออเดอร์ (${x})`)}>{{ paid: "Mock Paid", pending: "Mock Pending", failed: "Mock Failed" }[x]}</Button>)}</div>
      </>)}
      {box(6, "เปลี่ยนสถานะร้าน (สมาชิก)", <>
        <Select value={rest} onChange={(e) => setRest(e.target.value)}>{restaurants.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.status}/{r.sub})</option>)}</Select>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="danger" size="sm" loading={pending} onClick={() => call("test_expire_subscription", { p_restaurant: rest }, "สมาชิกหมดอายุ ร้านปิดชั่วคราว")}>ทำให้สมาชิกหมดอายุ</Button>
          <Button variant="success" size="sm" loading={pending} onClick={() => call("merchant_renew_subscription", { p_restaurant: rest, p_outcome: "paid", p_idempotency_key: `tc:${crypto.randomUUID()}` }, "ต่ออายุแล้ว (Mock)")}>ชำระค่าสมาชิก (Mock)</Button>
        </div>
      </>)}
      <Card className="lg:col-span-2 xl:col-span-3"><CardHeader title="8–12 จำลองการทำงานของออเดอร์" subtitle="เลือกออเดอร์แล้วกดตามลำดับ (ใช้ฟังก์ชันจริงชุดเดียวกับแอป)" /><CardBody className="space-y-3">
        <div className="flex flex-wrap items-center gap-2"><Select className="max-w-xl" value={order} onChange={(e) => setOrder(e.target.value)}>{orders.length ? orders.map((x) => <option key={x.id} value={x.id}>{x.label}</option>) : <option>ไม่มีออเดอร์ที่ดำเนินการอยู่</option>}</Select>
          {o && <Badge tone="blue">{o.status}</Badge>}</div>
        {o && <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" loading={pending} onClick={() => call("test_set_payment", { p_order: o.id, p_outcome: "paid" }, "ชำระเงินแล้ว (Mock)")}>Mock Paid</Button>
          <Button size="sm" variant="outline" loading={pending} onClick={() => call("test_set_payment", { p_order: o.id, p_outcome: "refund" }, "คืนเงินแล้ว (Mock)")}>Mock Refund</Button>
          <Button size="sm" loading={pending} onClick={() => call("test_advance_merchant", { p_order: o.id, p_action: "accept" }, "ร้านรับออเดอร์")}>ร้านรับ</Button>
          <Button size="sm" variant="outline" loading={pending} onClick={() => call("test_advance_merchant", { p_order: o.id, p_action: "reject" }, "ร้านปฏิเสธ")}>ร้านปฏิเสธ</Button>
          <Button size="sm" loading={pending} onClick={() => call("test_advance_merchant", { p_order: o.id, p_action: "prepare" }, "กำลังเตรียม")}>เตรียมอาหาร</Button>
          <Button size="sm" loading={pending} onClick={() => call("test_advance_merchant", { p_order: o.id, p_action: "ready" }, "อาหารพร้อม · กำลังหาไรเดอร์")}>อาหารพร้อม</Button>
          <Button size="sm" loading={pending} onClick={() => call("test_assign_rider", { p_order: o.id, p_rider: rider }, "ไรเดอร์รับงาน (atomic)")}>8 จำลองรับงาน ({riders.find((r) => r.id === rider)?.name})</Button>
          {!travel ? <Button size="sm" variant="secondary" disabled={!o.rider} onClick={autoTravel}><Play className="h-4 w-4" />9 จำลองการเดินทาง</Button>
            : <Button size="sm" variant="danger" onClick={() => { stop.current = true; }}>หยุดเดินทาง</Button>}
          <Button size="sm" loading={pending} onClick={() => call("test_rider_pickup", { p_order: o.id }, "ไรเดอร์รับอาหาร")}>รับอาหาร</Button>
          <Button size="sm" variant="success" loading={pending} onClick={() => call("test_complete_delivery", { p_order: o.id }, "ส่งสำเร็จ")}>10 จำลองส่งสำเร็จ</Button>
          <Button size="sm" variant="danger" loading={pending} onClick={() => { const reason = prompt("เหตุผลการยกเลิก (ทดสอบ)"); if (reason) call("cancel_order", { p_order: o.id, p_reason: reason, p_as: "admin" }, "ยกเลิกแล้ว"); }}>11 จำลองการยกเลิก</Button>
        </div>}
        <p className="text-xs text-ink-muted">เปิดหน้าติดตามออเดอร์ของลูกค้าในอีกแท็บเพื่อดูการอัปเดตแบบ Real-time</p>
      </CardBody></Card>
      <Card className="border-danger/30"><CardHeader title="15 Reset ข้อมูลทดสอบ" subtitle="ลบออเดอร์ ธุรกรรม การแจ้งเตือน และรีวิวทั้งหมด (เก็บบัญชี ร้าน เมนูไว้)" /><CardBody className="space-y-2">
        <Button variant="danger" block loading={pending} onClick={() => confirm("ยืนยัน Reset ข้อมูลทดสอบ? ไม่สามารถย้อนกลับได้ (ทำได้เฉพาะ Test Environment)") && call("test_reset_data", {}, "Reset ข้อมูลทดสอบแล้ว")}><RotateCcw className="h-4 w-4" />Reset ข้อมูลทดสอบ</Button>
        <Button variant="outline" block loading={pending} onClick={() => call("seed_test_data", {}, "สร้างข้อมูลตั้งต้นแล้ว (ถ้ายังไม่มี)")}>สร้างข้อมูลตั้งต้น (Seed)</Button>
      </CardBody></Card>
    </div>
  );
}
