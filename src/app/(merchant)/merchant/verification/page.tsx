import Link from "next/link";
import { CheckCircle2, Clock, FileWarning, XCircle } from "lucide-react";
import { getMerchant } from "@/features/merchant/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { DocumentUploader } from "@/components/forms/document-uploader";
import { dateOnly } from "@/lib/utils/format";

export const metadata = { title: "สถานะการตรวจสอบ" };
const DOCS = [
  { key: "id_card", label: "บัตรประชาชนเจ้าของร้าน", required: true }, { key: "storefront_photo", label: "รูปหน้าร้าน", required: true },
  { key: "food_license", label: "ใบอนุญาตจำหน่ายอาหาร (ถ้ามี)" }, { key: "business_license", label: "ทะเบียนพาณิชย์ (ถ้ามี)" },
  { key: "bank_book", label: "หน้าบัญชีธนาคาร", required: true }, { key: "other", label: "เอกสารอื่น ๆ / รูปอาหาร" },
];
const STATES = {
  pending: { icon: Clock, title: "รอตรวจสอบ", text: "ทีมงานกำลังตรวจสอบเอกสารและที่ตั้งร้าน เป้าหมายไม่เกิน 15 วันหลังได้รับเอกสารครบ", cls: "bg-warn-light text-[#B7791F]" },
  needs_revision: { icon: FileWarning, title: "ต้องแก้ไขเอกสาร", text: "กรุณาแก้ไขตามหมายเหตุ แล้วส่งใหม่", cls: "bg-warn-light text-[#B7791F]" },
  approved: { icon: CheckCircle2, title: "อนุมัติแล้ว", text: "ร้านพร้อมใช้งาน เริ่มทดลองใช้ฟรี 30 วัน", cls: "bg-success-light text-success" },
  rejected: { icon: XCircle, title: "ไม่อนุมัติ", text: "ติดต่อทีม IM หากต้องการข้อมูลเพิ่มเติม", cls: "bg-danger-light text-danger" },
} as const;

export default async function Verification() {
  const { ctx, restaurant: r } = await getMerchant({ allowUnapproved: true });
  const supabase = await createClient();
  const { data: docs } = await supabase.from("restaurant_documents").select("doc_type,status,uploaded_at").eq("restaurant_id", r.id).order("uploaded_at", { ascending: false });
  const st = STATES[r.verification_status as keyof typeof STATES] ?? STATES.pending;
  const missing = DOCS.filter((d) => d.required && !docs?.some((x) => x.doc_type === d.key));
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="สถานะการตรวจสอบร้าน" subtitle={r.name} />
      {r.status === "suspended" && <p className="rounded-xl bg-danger-light p-3 text-sm text-danger">ร้านถูกระงับโดยทีม IM กรุณาติดต่อฝ่ายช่วยเหลือ</p>}
      <div className={`flex gap-3 rounded-2xl p-4 ${st.cls}`}><st.icon className="h-7 w-7 shrink-0" />
        <div><p className="font-bold">{st.title}</p><p className="text-sm">{st.text}</p>
          {r.verification_note && <p className="mt-1 text-sm">หมายเหตุ: {r.verification_note}</p>}
          {r.submitted_at && <p className="mt-1 text-xs opacity-80">ส่งข้อมูลเมื่อ {dateOnly(r.submitted_at)}</p>}</div></div>
      {r.verification_status !== "approved" && r.verification_status !== "rejected" && (
        <Card><CardBody>
          <p className="mb-1 font-semibold">เอกสารประกอบการสมัคร</p>
          {missing.length > 0 && <p className="mb-2 text-sm text-danger">ยังขาด: {missing.map((m) => m.label).join(", ")}</p>}
          <DocumentUploader kind="restaurant" ownerId={r.id} userId={ctx.userId} types={DOCS} uploaded={docs ?? []} />
        </CardBody></Card>
      )}
      {r.verification_status === "needs_revision" && <Link href="/merchant/onboarding" className="block text-center text-brand">แก้ไขข้อมูลร้าน</Link>}
      {r.verification_status === "approved" && <Link href="/merchant" className="block rounded-xl bg-brand py-3 text-center font-medium text-white">ไปที่แดชบอร์ดร้าน</Link>}
      <Link href="/merchant/support" className="block text-center text-sm text-ink-muted">ติดต่อทีม IM</Link>
    </div>
  );
}
