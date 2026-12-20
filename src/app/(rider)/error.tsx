"use client";
import { ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
export default function E({ reset }: { reset: () => void }) {
  return <div className="p-4"><ErrorState description="กรุณาลองใหม่อีกครั้ง" action={<Button onClick={reset}>ลองใหม่</Button>} /></div>;
}
