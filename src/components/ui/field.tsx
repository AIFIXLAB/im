import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

const base = "w-full rounded-xl border border-line bg-white px-3.5 text-[15px] text-ink placeholder:text-ink-soft focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:bg-surface";

export function Field({ label, error, hint, children, required }: { label?: ReactNode; error?: string; hint?: ReactNode; children: ReactNode; required?: boolean }) {
  return (
    <label className="block space-y-1.5">
      {label && <span className="text-sm font-medium text-ink">{label}{required && <span className="text-danger"> *</span>}</span>}
      {children}
      {error ? <span role="alert" className="block text-xs text-danger">{error}</span> : hint ? <span className="block text-xs text-ink-muted">{hint}</span> : null}
    </label>
  );
}
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(base, "h-11", className)} {...rest} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn(base, "min-h-[88px] py-2.5", className)} {...rest} />;
});
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, ...rest }, ref) {
  return <select ref={ref} className={cn(base, "h-11 pr-8", className)} {...rest} />;
});
