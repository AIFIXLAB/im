"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { deleteMenuCategory, saveMenuCategory } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { EmptyState } from "@/components/common/states";
import { useToast } from "@/components/ui/toast";

export function CategoryManager({ restaurantId, cats }: { restaurantId: string; cats: { id: string; name: string; sort_order: number; count: number }[] }) {
  const [name, setName] = useState(""); const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  const run = (p: Promise<{ ok: boolean; error?: string }>) => start(async () => { const r = await p; r.ok ? router.refresh() : toast("error", r.error!); });
  const move = (i: number, d: number) => { const a = cats[i], b = cats[i + d]; if (!b) return;
    run(Promise.all([saveMenuCategory(restaurantId, a.name, a.id, i + d), saveMenuCategory(restaurantId, b.name, b.id, i)]).then((rs) => rs.find((r) => !r.ok) ?? { ok: true })); };
  return (
    <div className="max-w-xl space-y-3">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); run(saveMenuCategory(restaurantId, name, undefined, cats.length).then((r) => { if (r.ok) setName(""); return r; })); }}>
        <Input placeholder="ชื่อหมวด เช่น เมนูแนะนำ, เครื่องดื่ม" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" loading={pending} disabled={!name.trim()}>เพิ่ม</Button>
      </form>
      {!cats.length ? <EmptyState title="ยังไม่มีหมวดเมนู" /> : cats.map((c, i) => (
        <div key={c.id} className="flex items-center gap-2 rounded-2xl bg-white p-3 shadow-card">
          <Input defaultValue={c.name} className="h-10 flex-1" onBlur={(e) => e.target.value.trim() && e.target.value !== c.name && run(saveMenuCategory(restaurantId, e.target.value, c.id, i))} />
          <span className="w-16 text-center text-xs text-ink-muted">{c.count} เมนู</span>
          <button aria-label="เลื่อนขึ้น" disabled={!i || pending} onClick={() => move(i, -1)} className="disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
          <button aria-label="เลื่อนลง" disabled={i === cats.length - 1 || pending} onClick={() => move(i, 1)} className="disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
          <button aria-label="ลบ" onClick={() => confirm("ลบหมวดนี้? เมนูในหมวดจะย้ายไป “ไม่มีหมวด”") && run(deleteMenuCategory(c.id))}><Trash2 className="h-4 w-4 text-danger" /></button>
        </div>
      ))}
    </div>
  );
}
