import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { DataTable, SearchBar } from "@/components/tables/data-table";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/tables/pagination";
import { TestBadge } from "@/components/common/states";
import { VER, VEHICLE } from "@/features/admin/labels";
import { dateOnly } from "@/lib/utils/format";
export const metadata = { title: "ไรเดอร์" };
const PAGE = 25;
export default async function Riders({ searchParams }: { searchParams: Promise<{ q?: string; v?: string; online?: string; page?: string }> }) {
  const sp = await searchParams; const page = Math.max(1, Number(sp.page ?? 1));
  const supabase = await createClient();
  let q = supabase.from("riders").select("user_id,full_name,phone,vehicle,license_plate,verification_status,is_online,is_suspended,rating_avg,submitted_at,is_test", { count: "exact" })
    .order("submitted_at", { ascending: false, nullsFirst: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.q) { const s = sp.q.replace(/[%,()]/g, ""); q = q.or(`full_name.ilike.%${s}%,phone.ilike.%${s}%,license_plate.ilike.%${s}%`); }
  if (sp.v) q = q.eq("verification_status", sp.v);
  if (sp.online === "1") q = q.eq("is_online", true);
  const { data, count, error } = await q;
  if (error) throw error;
  type Row = NonNullable<typeof data>[number];
  return (
    <div>
      <PageHeader title="จัดการไรเดอร์" subtitle={`${count ?? 0} คน`} />
      <SearchBar action="/admin/riders" q={sp.q} placeholder="ชื่อ / เบอร์ / ทะเบียน">
        <select name="v" defaultValue={sp.v ?? ""} className="h-11 rounded-xl border border-line bg-white px-3"><option value="">ทุกสถานะ</option>{Object.entries(VER).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="online" value="1" defaultChecked={sp.online === "1"} />ออนไลน์</label>
      </SearchBar>
      <DataTable<Row> rows={data ?? []} rowKey={(r) => r.user_id} columns={[
        { key: "n", header: "ไรเดอร์", cell: (r) => <Link href={`/admin/riders/${r.user_id}`} className="font-semibold text-brand">{r.full_name} {r.is_test && <TestBadge />}</Link> },
        { key: "p", header: "โทร", cell: (r) => r.phone },
        { key: "veh", header: "พาหนะ", cell: (r) => `${VEHICLE[r.vehicle]} ${r.license_plate ?? ""}` },
        { key: "v", header: "ตรวจสอบ", cell: (r) => <Badge tone={VER[r.verification_status][1]}>{VER[r.verification_status][0]}</Badge> },
        { key: "o", header: "สถานะ", cell: (r) => r.is_suspended ? <Badge tone="red">ระงับ</Badge> : <Badge tone={r.is_online ? "green" : "gray"}>{r.is_online ? "ออนไลน์" : "ออฟไลน์"}</Badge> },
        { key: "r", header: "คะแนน", cell: (r) => Number(r.rating_avg).toFixed(2) },
        { key: "d", header: "สมัคร", cell: (r) => dateOnly(r.submitted_at) },
      ]} />
      <Pagination page={page} total={count ?? 0} pageSize={PAGE} href={(p) => `/admin/riders?q=${sp.q ?? ""}&v=${sp.v ?? ""}&page=${p}`} />
    </div>
  );
}
