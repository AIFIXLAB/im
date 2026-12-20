import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "success";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-600 active:bg-brand-700 shadow-sm",
  secondary: "bg-brand-light text-brand hover:bg-[#FFE4D1] active:bg-[#FFD6BA]",
  outline: "border border-line bg-white text-ink hover:bg-surface active:bg-line",
  ghost: "text-ink-muted hover:bg-surface active:bg-line",
  danger: "bg-danger text-white hover:brightness-95 active:brightness-90",
  success: "bg-success text-white hover:brightness-95 active:brightness-90",
};
const SIZES: Record<Size, string> = { sm: "h-9 px-3 text-sm rounded-lg", md: "h-11 px-4 text-[15px] rounded-xl", lg: "h-12 px-5 text-base rounded-xl" };

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant; size?: Size; loading?: boolean; block?: boolean;
}

/** States: normal, hover, active, disabled, loading (UI spec §2) */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, block, className, children, disabled, ...rest }, ref) {
  return (
    <button ref={ref} disabled={disabled || loading} aria-busy={loading || undefined}
      className={cn("inline-flex select-none items-center justify-center gap-2 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-50",
        VARIANTS[variant], SIZES[size], block && "w-full", className)} {...rest}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});
