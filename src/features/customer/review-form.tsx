"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { submitReview } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

function Stars({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div><p className="mb-1 text-sm">{label}</p>
      <div className="flex gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((v) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} aria-label={`${v} ดาว`} onClick={() => onChange(v)}>
            <Star className={`h-8 w-8 ${v <= value ? "fill-warn text-warn" : "text-line"}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function ReviewForm({ orderId, hasRider }: { orderId: string; hasRider: boolean }) {
  const [r, setR] = useState(0); const [rr, setRr] = useState(0); const [c, setC] = useState("");
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  return (
    <Card><CardBody className="space-y-3">
      <p className="font-semibold">ให้คะแนนออเดอร์นี้</p>
      <Stars label="ร้านอาหาร" value={r} onChange={setR} />
      {hasRider && <Stars label="ไรเดอร์" value={rr} onChange={setRr} />}
      <Textarea placeholder="เล่าประสบการณ์ (ไม่บังคับ)" value={c} maxLength={1000} onChange={(e) => setC(e.target.value)} />
      <Button block disabled={!r} loading={pending} onClick={() => start(async () => {
        const res = await submitReview(orderId, r, hasRider && rr ? rr : null, c);
        if (!res.ok) toast("error", res.error); else { toast("success", "ขอบคุณสำหรับรีวิว"); router.refresh(); }
      })}>ส่งรีวิว</Button>
    </CardBody></Card>
  );
}
