import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { SettingRow, CategoryEditor } from "@/features/admin/settings-editor";
import { dateTime } from "@/lib/utils/format";
export const metadata = { title: "ตั้งค่าระบบ" };
export default async function Settings() {
  const supabase = await createClient();
  const [{ data: settings }, { data: cats }] = await Promise.all([
    supabase.from("system_settings").select("*").order("key"),
    supabase.from("food_categories").select("*").order("sort_order"),
  ]);
  const pendingKeys = (settings ?? []).filter((s) => s.value === null).map((s) => s.key);
  return (
    <div className="space-y-4">
      <PageHeader title="ตั้งค่าระบบ" subtitle="ตัวเลขทางธุรกิจที่ยังไม่อนุมัติเก็บเป็นค่าว่าง ระบบจะไม่เดาตัวเลขเอง — ทุกการแก้ไขต้องระบุเหตุผลและบันทึก Audit Log" />
      {pendingKeys.length > 0 && <p className="rounded-xl bg-warn-light p-3 text-sm text-[#B7791F]">รอกำหนดค่า: {pendingKeys.join(", ")}</p>}
      <Card><CardHeader title="ค่าระบบ" /><CardBody className="divide-y divide-line">
        {(settings ?? []).map((s) => <SettingRow key={s.key} k={s.key} value={s.value} description={s.description} updated={s.updated_at ? dateTime(s.updated_at) : ""} />)}
      </CardBody></Card>
      <Card><CardHeader title="หมวดหมู่อาหาร (ลูกค้าเห็น)" /><CardBody><CategoryEditor cats={cats ?? []} /></CardBody></Card>
    </div>
  );
}
