"use client";
import { ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md p-6">
      <ErrorState description={error.digest ? `รหัสอ้างอิง ${error.digest}` : "กรุณาลองใหม่อีกครั้ง"} action={<Button onClick={reset}>ลองใหม่</Button>} />
    </main>
  );
}
