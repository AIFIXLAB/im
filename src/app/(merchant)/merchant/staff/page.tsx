import { getMerchant } from "@/features/merchant/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/states";
import { RpcButton } from "@/components/common/rpc-button";
import { StaffForm, PERM_LABEL } from "@/features/merchant/staff-form";
export const metadata = { title: "พนักงาน" };
export default async function Staff() {
  const { restaurant: r, isOwner } = await getMerchant();
  const supabase = await createClient();
  const { data: staff } = await supabase.rpc("merchant_staff_list", { p_restaurant: r.id });
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="พนักงานและสิทธิ์" subtitle="พนักงานใช้บัญชี IM ของตัวเอง แล้วสลับไปบทบาท “ร้านค้า”" />
      {isOwner ? <StaffForm restaurantId={r.id} /> : <p className="rounded-xl bg-warn-light p-3 text-sm">เฉพาะเจ้าของร้านเท่านั้นที่จัดการพนักงานได้</p>}
      {!staff?.length ? <EmptyState title="ยังไม่มีพนักงาน" /> : (staff as { id: string; full_name: string; email: string; permissions: string[] }[]).map((s) => (
        <Card key={s.id}><CardBody className="flex flex-wrap items-center gap-2">
          <span className="flex-1"><b>{s.full_name || "-"}</b><span className="block text-xs text-ink-muted">{s.email}</span></span>
          {s.permissions.map((p) => <Badge key={p} tone="blue">{PERM_LABEL[p]}</Badge>)}
          {isOwner && <RpcButton size="sm" variant="ghost" fn="merchant_remove_staff" args={{ p_staff: s.id }} confirm="ยกเลิกสิทธิ์พนักงานคนนี้?" revalidate="/merchant/staff">ลบ</RpcButton>}
        </CardBody></Card>
      ))}
    </div>
  );
}
