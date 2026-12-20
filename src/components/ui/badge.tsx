import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import type { Tone } from "@/features/orders/status";

const TONES: Record<Tone, string> = {
  orange: "bg-brand-light text-brand", blue: "bg-info-light text-info", purple: "bg-purple-light text-purple",
  green: "bg-success-light text-success", red: "bg-danger-light text-danger", gray: "bg-surface text-ink-muted border border-line",
  yellow: "bg-warn-light text-[#B7791F]",
};
export function Badge({ tone = "gray", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[tone], className)}>{children}</span>;
}
