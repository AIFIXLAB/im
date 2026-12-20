"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bike, Check, ChevronDown, LogOut, Shield, Store, UtensilsCrossed, UserCircle2 } from "lucide-react";
import { ROLE_LABEL } from "@/config/brand";
import { runRpc } from "@/features/rpc/actions";
import { signOutAction } from "@/features/auth/actions";
import { useToast } from "@/components/ui/toast";
import type { AppRole, UserRole } from "@/types/domain";
import { cn } from "@/lib/utils/cn";

const ICON = { customer: UtensilsCrossed, merchant: Store, rider: Bike, admin: Shield } as const;
const STATUS_TH: Record<string, string> = { pending: "รอตรวจสอบ", rejected: "ไม่ผ่าน", suspended: "ระงับ", expired: "หมดอายุ" };

/** Switch between roles on the same account without logging in again (spec 5.2) */
export function RoleSwitcher({ current, roles, isAdmin, name, dark }: { current: AppRole; roles: UserRole[]; isAdmin: boolean; name: string; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const list: { role: AppRole; status: string }[] = roles.filter((r) => r.role !== "admin" || isAdmin);
  const missing = (["merchant", "rider"] as const).filter((r) => !roles.some((x) => x.role === r));

  const go = (role: AppRole) => start(async () => {
    const res = await runRpc("switch_active_role", { p_role: role });
    if (!res.ok) { toast("error", res.error); return; }
    setOpen(false);
    router.push(`/${role}`);
    router.refresh();
  });

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-expanded={open}
        className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium", dark ? "text-white hover:bg-white/10" : "bg-white text-ink shadow-card hover:bg-surface")}>
        <UserCircle2 className="h-5 w-5" /><span className="hidden max-w-[120px] truncate sm:inline">{name || "บัญชี"}</span><ChevronDown className="h-4 w-4" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-line bg-white p-2 text-ink shadow-xl">
            <p className="px-3 pb-1 pt-2 text-xs text-ink-muted">สลับบทบาท</p>
            {list.map((r) => {
              const Icon = ICON[r.role];
              return (
                <button key={r.role} disabled={pending} onClick={() => go(r.role)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-surface disabled:opacity-60">
                  <Icon className="h-5 w-5 text-brand" />
                  <span className="flex-1">{ROLE_LABEL[r.role]}{STATUS_TH[r.status] && <span className="ml-1 text-xs text-ink-muted">({STATUS_TH[r.status]})</span>}</span>
                  {r.role === current && <Check className="h-4 w-4 text-brand" />}
                </button>
              );
            })}
            {missing.map((r) => (
              <a key={r} href={`/${r}/onboarding`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink-muted hover:bg-surface">
                + สมัครเป็น{ROLE_LABEL[r]}
              </a>
            ))}
            <div className="my-1 border-t border-line" />
            <form action={signOutAction}>
              <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-danger hover:bg-danger-light"><LogOut className="h-5 w-5" />ออกจากระบบ</button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
