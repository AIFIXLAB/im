"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { markNotificationsRead } from "@/features/customer/actions";
import { Button } from "@/components/ui/button";
export function MarkAllRead({ path }: { path: string }) {
  const [p, start] = useTransition(); const router = useRouter();
  return <Button size="sm" variant="ghost" loading={p} onClick={() => start(async () => { await markNotificationsRead(path); router.refresh(); })}>อ่านทั้งหมดแล้ว</Button>;
}
