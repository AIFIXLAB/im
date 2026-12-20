"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveCategory, updateSetting } from "./actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

export function SettingRow({ k, value, description, updated }: { k: string; value: unknown; description: string; updated: string }) {
  const kind: "number" | "boolean" | "locked" = k === "environment" ? "locked" : typeof value === "boolean" ? "boolean" : "number";
  const [v, setV] = useState(value == null ? "" : String(value)); const [reason, setReason] = useState("");
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  const changed = v !== (value == null ? "" : String(value));
  return (
    <div className="grid gap-2 py-3 md:grid-cols-[1fr_auto] md:items-center">
      <div><p className="font-mono text-sm font-semibold">{k} {value === null && <Badge tone="yellow">ยังไม่กำหนด</Badge>}</p><p className="text-sm text-ink-muted">{description}</p>{updated && <p className="text-[11px] text-ink-soft">แก้ไขล่าสุด {updated}</p>}</div>
      {kind === "locked" ? <Badge tone="blue">{String(value)} (ตั้งโดย Deploy)</Badge> : (
        <div className="flex flex-wrap items-center gap-2">
          {kind === "boolean"
            ? <select className="h-10 rounded-lg border border-line px-2" value={v} onChange={(e) => setV(e.target.value)}><option value="true">เปิด</option><option value="false">ปิด</option></select>
            : <Input className="h-10 w-28" type="number" min={0} step="0.5" placeholder="ว่าง" value={v} onChange={(e) => setV(e.target.value)} />}
          {changed && <Input className="h-10 w-48" placeholder="เหตุผล (จำเป็น)" value={reason} onChange={(e) => setReason(e.target.value)} />}
          {changed && <Button size="sm" loading={pending} disabled={!reason.trim()} onClick={() => start(async () => {
            const r = await updateSetting(k, v, kind, reason); if (!r.ok) toast("error", r.error); else { toast("success", "บันทึกแล้ว"); setReason(""); router.refresh(); } })}>บันทึก</Button>}
        </div>
      )}
    </div>
  );
}

type Cat = { id: string; slug: string; name_th: string; name_en: string | null; sort_order: number; is_active: boolean };
export function CategoryEditor({ cats }: { cats: Cat[] }) {
  const [rows, setRows] = useState(cats); const [nw, setNw] = useState({ slug: "", name_th: "", name_en: "" });
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  const save = (c: Partial<Cat> & { slug: string; name_th: string; is_active: boolean }) => start(async () => { const r = await saveCategory({ ...c, name_en: c.name_en ?? undefined }); if (!r.ok) toast("error", r.error); else { toast("success", "บันทึกหมวดแล้ว"); router.refresh(); } });
  return (
    <div className="space-y-2">
      {rows.map((c, i) => (
        <div key={c.id} className="flex flex-wrap items-center gap-2">
          <Input className="h-9 w-16" type="number" value={c.sort_order} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, sort_order: Number(e.target.value) } : x)))} />
          <Input className="h-9 w-40" value={c.name_th} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name_th: e.target.value } : x)))} />
          <Input className="h-9 w-36" value={c.name_en ?? ""} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name_en: e.target.value } : x)))} />
          <code className="text-xs text-ink-muted">{c.slug}</code>
          <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={c.is_active} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, is_active: e.target.checked } : x)))} />แสดง</label>
          <Button size="sm" variant="outline" loading={pending} onClick={() => save(c)}>บันทึก</Button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        <Input className="h-9 w-36" placeholder="slug เช่น halal" value={nw.slug} onChange={(e) => setNw({ ...nw, slug: e.target.value.toLowerCase() })} />
        <Input className="h-9 w-40" placeholder="ชื่อไทย" value={nw.name_th} onChange={(e) => setNw({ ...nw, name_th: e.target.value })} />
        <Input className="h-9 w-36" placeholder="English" value={nw.name_en} onChange={(e) => setNw({ ...nw, name_en: e.target.value })} />
        <Button size="sm" loading={pending} disabled={!nw.slug || !nw.name_th} onClick={() => { save({ ...nw, sort_order: rows.length + 1, is_active: true }); setNw({ slug: "", name_th: "", name_en: "" }); }}>+ เพิ่มหมวด</Button>
      </div>
    </div>
  );
}
