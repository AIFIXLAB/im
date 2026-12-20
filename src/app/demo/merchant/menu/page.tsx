"use client";
import Image from "next/image";
import { useState } from "react";
import { useAct, useDemo } from "@/demo/store";
import { actions } from "@/demo/engine";
import { MerchantBar } from "@/demo/ui/merchant-bar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { baht } from "@/lib/utils/format";
export default function DemoMenu() {
  const { s } = useDemo(); const act = useAct();
  const r = s.restaurants.find((x) => x.id === s.actingRestaurantId)!;
  const [n, setN] = useState({ name: "", price: "" });
  return (
    <div>
      <MerchantBar />
      <div className="mb-4 flex flex-wrap gap-2 rounded-2xl bg-white p-3 shadow-card">
        <Input className="h-10 flex-1" placeholder="ชื่อเมนูใหม่" value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} />
        <Input className="h-10 w-28" type="number" placeholder="ราคา" value={n.price} onChange={(e) => setN({ ...n, price: e.target.value })} />
        <Button onClick={() => { if (act((d) => actions.saveItem(d, r.id, { name: n.name, price: Number(n.price) }), "เพิ่มเมนูแล้ว") !== undefined || true) setN({ name: "", price: "" }); }} disabled={!n.name || !n.price}>เพิ่มเมนู</Button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {r.items.map((m) => (
          <div key={m.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-card">
            <div className="relative h-16 w-16 rounded-xl bg-brand-light"><Image src={m.image} alt="" fill sizes="64px" className="object-contain p-1" /></div>
            <div className="flex-1"><p className="font-medium">{m.name}</p><p className="text-sm font-bold text-brand">{baht(m.price)}</p></div>
            <Button size="sm" variant="ghost" onClick={() => { const p = prompt("ราคาใหม่", String(m.price)); if (p) act((d) => actions.saveItem(d, r.id, { id: m.id, name: m.name, price: Number(p) }), "บันทึกราคาแล้ว"); }}>แก้ราคา</Button>
            <label className="flex items-center gap-1 text-sm"><input type="checkbox" className="accent-[#22A06B]" checked={m.available} onChange={() => act((d) => actions.toggleItem(d, r.id, m.id))} />{m.available ? "พร้อมขาย" : "หมด"}</label>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-ink-muted">ออเดอร์ที่สั่งไปแล้วเก็บชื่อและราคาเดิม (Snapshot) การแก้ราคาไม่กระทบออเดอร์เก่า</p>
    </div>
  );
}
