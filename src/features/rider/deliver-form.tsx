"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2 } from "lucide-react";
import { runRpc } from "@/features/rpc/actions";
import { getBrowserClient } from "@/lib/supabase/client";
import { validateUpload } from "@/lib/validations/schemas";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

/** Delivery confirmation: customer OTP + optional photo proof (private storage) */
export function DeliverForm({ orderId, userId }: { orderId: string; userId: string }) {
  const [otp, setOtp] = useState(""); const [proof, setProof] = useState<string | null>(null); const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  const upload = async (f?: File) => {
    if (!f) return; const err = validateUpload(f, "image"); if (err) { toast("error", err); return; }
    setUploading(true); const path = `${userId}/proof/${orderId}-${Date.now()}.${f.name.split(".").pop()}`;
    const { error } = await getBrowserClient().storage.from("documents").upload(path, f, { contentType: f.type });
    setUploading(false); if (error) toast("error", "อัปโหลดไม่สำเร็จ"); else setProof(path);
  };
  return (
    <Card><CardBody className="space-y-3">
      <p className="font-semibold">ยืนยันส่งอาหารสำเร็จ</p>
      <Input inputMode="numeric" maxLength={4} placeholder="รหัส OTP 4 หลักจากลูกค้า" className="text-center text-2xl tracking-[0.5em]" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} />
      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line p-3 text-sm text-ink-muted">
        {proof ? <CheckCircle2 className="h-5 w-5 text-success" /> : <Camera className="h-5 w-5" />}{uploading ? "กำลังอัปโหลด..." : proof ? "แนบรูปหลักฐานแล้ว" : "ถ่ายรูปหลักฐานการส่ง (ไม่บังคับ)"}
        <input type="file" hidden accept="image/*" capture="environment" onChange={(e) => upload(e.target.files?.[0])} />
      </label>
      <Button block size="lg" variant="success" loading={pending} disabled={otp.length !== 4 || uploading} onClick={() => start(async () => {
        const r = await runRpc("rider_confirm_delivery", { p_order: orderId, p_otp: otp, p_proof_path: proof }, "/rider");
        if (!r.ok) { toast("error", r.error); return; }
        toast("success", "ส่งสำเร็จ! ค่ารอบเข้าบัญชีรายได้แล้ว"); router.push("/rider"); router.refresh();
      })}>ยืนยันส่งสำเร็จ</Button>
    </CardBody></Card>
  );
}
