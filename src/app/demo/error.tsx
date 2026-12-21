"use client";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Demo-only error screen: if saved demo data in this browser is broken, the user can wipe it and start fresh */
export default function DemoError({ reset }: { error: Error; reset: () => void }) {
  const wipe = () => {
    try { Object.keys(localStorage).filter((k) => k.startsWith("im.demo")).forEach((k) => localStorage.removeItem(k)); } catch { /* storage blocked */ }
    location.reload();
  };
  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl border border-danger/30 bg-danger-light p-6 text-center">
      <AlertTriangle className="mx-auto h-9 w-9 text-danger" />
      <p className="mt-2 font-bold">เปิดหน้านี้ไม่สำเร็จ</p>
      <p className="mt-1 text-sm text-ink-muted">ข้อมูลจำลองที่บันทึกในเบราว์เซอร์นี้อาจมาจากเวอร์ชันเก่า</p>
      <div className="mt-4 flex justify-center gap-2">
        <Button variant="outline" onClick={reset}>ลองใหม่</Button>
        <Button onClick={wipe}>ล้างข้อมูลจำลองแล้วเริ่มใหม่</Button>
      </div>
    </div>
  );
}
