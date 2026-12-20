import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

export function PageHeader({ title, subtitle, back, action }: { title: ReactNode; subtitle?: ReactNode; back?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      {back && (
        <Link href={back} aria-label="ย้อนกลับ" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white shadow-card hover:bg-surface">
          <ChevronLeft className="h-5 w-5" />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-xl font-bold text-ink">{title}</h1>
        {subtitle && <p className="text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, hint, icon, tone = "orange" }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: "orange" | "green" | "blue" | "purple" | "red" }) {
  const tones = { orange: "bg-brand-light text-brand", green: "bg-success-light text-success", blue: "bg-info-light text-info", purple: "bg-purple-light text-purple", red: "bg-danger-light text-danger" };
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
      <div className="flex items-center gap-2 text-sm text-ink-muted">
        {icon && <span className={`grid h-8 w-8 place-items-center rounded-lg ${tones[tone]}`}>{icon}</span>}
        {label}
      </div>
      <div className="mt-2 text-2xl font-bold text-ink">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-ink-muted">{hint}</div>}
    </div>
  );
}
