"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileUp } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/client";
import { validateUpload } from "@/lib/validations/schemas";
import { registerDocument } from "@/features/merchant/actions";
import { useToast } from "@/components/ui/toast";

/** Uploads to the PRIVATE "documents" bucket under the user's own folder, then records it for review */
export function DocumentUploader({ kind, ownerId, userId, types, uploaded }: {
  kind: "restaurant" | "rider"; ownerId: string; userId: string; types: { key: string; label: string; required?: boolean }[]; uploaded: { doc_type: string; status: string }[];
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast(); const router = useRouter();
  const upload = async (docType: string, f?: File) => {
    if (!f) return;
    const err = validateUpload(f, "document"); if (err) { toast("error", err); return; }
    setBusy(docType);
    const sb = getBrowserClient();
    const ext = (f.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${userId}/${kind}/${docType}-${Date.now()}.${ext}`;
    const { error } = await sb.storage.from("documents").upload(path, f, { contentType: f.type, upsert: false });
    if (error) { toast("error", "อัปโหลดไม่สำเร็จ กรุณาลองใหม่"); setBusy(null); return; }
    const r = await registerDocument(kind, ownerId, docType, path);
    setBusy(null);
    if (!r.ok) toast("error", r.error); else { toast("success", "อัปโหลดเอกสารแล้ว"); router.refresh(); }
  };
  return (
    <div className="space-y-2">
      {types.map((t) => {
        const done = uploaded.filter((u) => u.doc_type === t.key);
        return (
          <label key={t.key} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-white p-3 hover:border-brand/40">
            {done.length ? <CheckCircle2 className="h-6 w-6 text-success" /> : <FileUp className="h-6 w-6 text-brand" />}
            <span className="flex-1 text-sm"><b>{t.label}</b>{t.required && <span className="text-danger"> *</span>}
              <span className="block text-xs text-ink-muted">{busy === t.key ? "กำลังอัปโหลด..." : done.length ? `อัปโหลดแล้ว ${done.length} ไฟล์ · แตะเพื่อเพิ่ม` : "JPG / PNG / WebP / PDF ไม่เกิน 10MB"}</span></span>
            <input type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf" disabled={!!busy} onChange={(e) => upload(t.key, e.target.files?.[0])} />
          </label>
        );
      })}
      <p className="text-xs text-ink-muted">เอกสารเก็บในพื้นที่ส่วนตัว เห็นได้เฉพาะคุณและเจ้าหน้าที่ตรวจสอบ</p>
    </div>
  );
}
