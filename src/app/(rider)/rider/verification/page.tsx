import Link from "next/link";
import { CheckCircle2, Clock, FileWarning, XCircle } from "lucide-react";
import { getRider } from "@/features/rider/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { DocumentUploader } from "@/components/forms/document-uploader";
import { RIDER_DOCS } from "@/features/rider/docs";
export const metadata = { title: "สถานะบัญชีไรเดอร์" };
const ST = {
  pending: [Clock, "รอตรวจสอบ", "ทีมงานกำลังตรวจสอบเอกสาร", "bg-warn-light text-[#B7791F]"], needs_revision: [FileWarning, "เอกสารไม่ครบ", "กรุณาอัปโหลดเอกสารเพิ่มเติม", "bg-warn-light text-[#B7791F]"],
  approved: [CheckCircle2, "ผ่านการอนุมัติ", "เปิดออนไลน์เพื่อรับงานได้เลย", "bg-success-light text-success"], rejected: [XCircle, "ไม่ผ่าน", "ติดต่อทีม IM เพื่อสอบถาม", "bg-danger-light text-danger"],
} as const;
export default async function Verification() {
  const { ctx, rider } = await getRider({ allowUnapproved: true });
  const supabase = await createClient();
  const { data: docs } = await supabase.from("rider_documents").select("doc_type,status").eq("rider_id", ctx.userId);
  const [Icon, title, text, cls] = ST[rider.verification_status as keyof typeof ST] ?? ST.pending;
  return (
    <div className="space-y-4 p-4">
      <PageHeader title="สถานะบัญชีไรเดอร์" />
      {rider.is_suspended && <p className="rounded-xl bg-danger-light p-3 text-sm text-danger">บัญชีถูกระงับชั่วคราว กรุณาติดต่อทีม IM</p>}
      <div className={`flex gap-3 rounded-2xl p-4 ${cls}`}><Icon className="h-7 w-7" /><div><p className="font-bold">{title}</p><p className="text-sm">{text}</p>{rider.verification_note && <p className="text-sm">หมายเหตุ: {rider.verification_note}</p>}</div></div>
      {rider.verification_status !== "approved" && <Card><CardBody><p className="mb-2 font-semibold">เอกสาร</p><DocumentUploader kind="rider" ownerId={ctx.userId} userId={ctx.userId} types={RIDER_DOCS} uploaded={docs ?? []} /></CardBody></Card>}
      {rider.verification_status !== "approved" && <Link href="/rider/onboarding" className="block text-center text-sm text-brand">แก้ไขข้อมูลการสมัคร</Link>}
      {rider.verification_status === "approved" && !rider.is_suspended && <Link href="/rider" className="block rounded-xl bg-brand py-3 text-center text-white">ไปหน้าหลักไรเดอร์</Link>}
      <Link href="/rider/support" className="block text-center text-sm text-ink-muted">ติดต่อทีม IM</Link>
    </div>
  );
}
