"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { runRpc } from "@/features/rpc/actions";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { baht } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export function RenewButton({ restaurantId, fee, testEnv }: { restaurantId: string; fee: number; testEnv: boolean }) {
  const [outcome, setOutcome] = useState<"paid" | "failed" | "pending">("paid");
  const [pending, start] = useTransition(); const toast = useToast(); const router = useRouter();
  const key = useRef(""); if (!key.current && typeof crypto !== "undefined") key.current = `renew:${crypto.randomUUID()}`;
  return (
    <div className="space-y-2">
      {testEnv && <div className="flex gap-2 rounded-xl bg-warn-light p-2 text-sm">ผลลัพธ์จำลอง:
        {(["paid", "pending", "failed"] as const).map((o) => <button key={o} onClick={() => setOutcome(o)} className={cn("rounded px-2", outcome === o && "bg-white font-semibold text-brand")}>{{ paid: "สำเร็จ", pending: "รอ", failed: "ล้มเหลว" }[o]}</button>)}</div>}
      <Button block size="lg" loading={pending} onClick={() => start(async () => {
        const r = await runRpc<{ status: string; duplicate?: boolean }>("merchant_renew_subscription", { p_restaurant: restaurantId, p_outcome: outcome, p_idempotency_key: key.current }, "/merchant");
        key.current = `renew:${crypto.randomUUID()}`;
        if (!r.ok) { toast("error", r.error); return; }
        if (r.data.status === "paid") toast("success", "ต่ออายุสมาชิกเรียบร้อย"); else toast("error", r.data.status === "failed" ? "ชำระเงินไม่สำเร็จ" : "รอการชำระเงิน");
        router.refresh();
      })}>ต่ออายุ 1 เดือน · {baht(fee)} (Mock Payment)</Button>
    </div>
  );
}
