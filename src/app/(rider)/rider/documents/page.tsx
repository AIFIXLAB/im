import { getRider } from "@/features/rider/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { DocumentUploader } from "@/components/forms/document-uploader";
import { RIDER_DOCS } from "@/features/rider/docs";
export default async function Documents() {
  const { ctx } = await getRider({ allowUnapproved: true });
  const supabase = await createClient();
  const { data: docs } = await supabase.from("rider_documents").select("doc_type,status").eq("rider_id", ctx.userId);
  return <div className="p-4"><PageHeader title="เอกสารของฉัน" back="/rider/profile" /><Card><CardBody>
    <p className="mb-2 text-sm text-ink-muted">อัปโหลดเอกสารฉบับใหม่เมื่อหมดอายุ (เช่น ใบขับขี่)</p>
    <DocumentUploader kind="rider" ownerId={ctx.userId} userId={ctx.userId} types={RIDER_DOCS} uploaded={docs ?? []} /></CardBody></Card></div>;
}
