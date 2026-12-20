import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { DataTable, SearchBar } from "@/components/tables/data-table";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/tables/pagination";
import { TestBadge } from "@/components/common/states";
import { dateOnly } from "@/lib/utils/format";
import { RST, VER } from "@/features/admin/labels";

export const metadata = { title: "ร้านค้า" };
const PAGE = 25;

export default async function Restaurants({ searchParams }: { searchParams: Promise<{ q?: string; v?: string; page?: string }> }) {
  const sp = await searchParams; const page = Math.max(1, Number(sp.page ?? 1));
  const supabase = await createClient();
  let q = supabase.from("restaurants").select("id,name,owner_name,phone,status,verification_status,submitted_at,created_at,is_test,rating_avg,subscriptions(status,trial_end,current_period_end)", { count: "exact" })
    .order("submitted_at", { ascending: false, nullsFirst: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.q) q = q.or(`name.ilike.%${sp.q.replace(/[%,()]/g, "")}%,phone.ilike.%${sp.q.replace(/[%,()]/g, "")}%`);
  if (sp.v) q = q.eq("verification_status", sp.v);
  const { data, count, error } = await q;
  if (error) throw error;
  type Row = NonNullable<typeof data>[number];
  return (
    <div>
      <PageHeader title="จัดการร้านค้า" subtitle={`${count ?? 0} ร้าน`} />
      <SearchBar action="/admin/restaurants" q={sp.q} placeholder="ค้นหาชื่อร้าน / เบอร์โทร">
        <select name="v" defaultValue={sp.v ?? ""} className="h-11 rounded-xl border border-line bg-white px-3"><option value="">ทุกสถานะตรวจสอบ</option>{Object.entries(VER).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
      </SearchBar>
      <DataTable<Row> rows={data ?? []} rowKey={(r) => r.id} columns={[
        { key: "n", header: "ร้าน", cell: (r) => <Link href={`/admin/restaurants/${r.id}`} className="font-semibold text-brand">{r.name} {r.is_test && <TestBadge />}</Link> },
        { key: "o", header: "เจ้าของ", cell: (r) => <>{r.owner_name}<span className="block text-xs text-ink-muted">{r.phone}</span></> },
        { key: "v", header: "ตรวจสอบ", cell: (r) => <Badge tone={VER[r.verification_status][1]}>{VER[r.verification_status][0]}</Badge> },
        { key: "s", header: "สถานะร้าน", cell: (r) => <Badge tone={RST[r.status][1]}>{RST[r.status][0]}</Badge> },
        { key: "m", header: "สมาชิก", cell: (r) => { const s = (r.subscriptions as unknown as { status: string; trial_end: string; current_period_end: string } | null); return s ? <>{s.status}<span className="block text-xs text-ink-muted">ถึง {dateOnly(s.status === "trial" ? s.trial_end : s.current_period_end)}</span></> : "-"; } },
        { key: "d", header: "ส่งข้อมูล", cell: (r) => dateOnly(r.submitted_at) },
      ]} />
      <Pagination page={page} total={count ?? 0} pageSize={PAGE} href={(p) => `/admin/restaurants?q=${sp.q ?? ""}&v=${sp.v ?? ""}&page=${p}`} />
    </div>
  );
}
