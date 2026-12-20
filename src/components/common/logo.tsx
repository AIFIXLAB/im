import Image from "next/image";
import { cn } from "@/lib/utils/cn";

/** Approved IM logo file — do not redraw (Additional Requirements §1) */
export function Logo({ size = 40, className, withText }: { size?: number; className?: string; withText?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Image src="/logo/im-logo.png" alt="IM" width={size} height={size} priority className="shrink-0" />
      {withText && <span className="text-lg font-bold text-ink">อิ่ม <span className="text-brand">IM</span></span>}
    </span>
  );
}
