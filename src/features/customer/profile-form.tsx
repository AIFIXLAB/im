"use client";
import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, UserCircle2 } from "lucide-react";
import { updateAvatar, updateProfile } from "./actions";
import { getBrowserClient } from "@/lib/supabase/client";
import { validateUpload } from "@/lib/validations/schemas";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

export function ProfileForm({ userId, name, phone, email, avatar }: { userId: string; name: string; phone: string | null; email: string | null; avatar: string | null }) {
  const [v, setV] = useState({ full_name: name, phone: phone ?? "" });
  const [pending, start] = useTransition(); const [uploading, setUploading] = useState(false);
  const file = useRef<HTMLInputElement>(null); const toast = useToast(); const router = useRouter();
  const onFile = async (f?: File) => {
    if (!f) return;
    const err = validateUpload(f, "image"); if (err) { toast("error", err); return; }
    setUploading(true);
    const sb = getBrowserClient(); const path = `${userId}/avatar-${Date.now()}.${f.name.split(".").pop()}`;
    const { error } = await sb.storage.from("media").upload(path, f, { upsert: false, contentType: f.type });
    if (error) { toast("error", "อัปโหลดไม่สำเร็จ"); setUploading(false); return; }
    const url = sb.storage.from("media").getPublicUrl(path).data.publicUrl;
    const r = await updateAvatar(url); setUploading(false);
    if (!r.ok) toast("error", r.error); else { toast("success", "อัปเดตรูปโปรไฟล์แล้ว"); router.refresh(); }
  };
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await updateProfile(v); r.ok ? toast("success", "บันทึกแล้ว") : toast("error", r.error); router.refresh(); }); }}>
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => file.current?.click()} className="relative h-20 w-20 overflow-hidden rounded-full bg-brand-light" aria-label="เปลี่ยนรูปโปรไฟล์">
          {avatar ? <Image src={avatar} alt="" fill sizes="80px" className="object-cover" /> : <UserCircle2 className="h-20 w-20 text-brand/40" />}
          <span className="absolute bottom-0 right-0 grid h-7 w-7 place-items-center rounded-full bg-brand text-white"><Camera className="h-4 w-4" /></span>
        </button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <div className="text-sm text-ink-muted">{uploading ? "กำลังอัปโหลด..." : "แตะเพื่อเปลี่ยนรูป (JPG/PNG/WebP ≤ 5MB)"}<br />{email}</div>
      </div>
      <Field label="ชื่อ-นามสกุล"><Input value={v.full_name} onChange={(e) => setV({ ...v, full_name: e.target.value })} /></Field>
      <Field label="เบอร์โทรศัพท์"><Input value={v.phone} inputMode="numeric" onChange={(e) => setV({ ...v, phone: e.target.value })} /></Field>
      <Button type="submit" block loading={pending}>บันทึกข้อมูล</Button>
    </form>
  );
}
