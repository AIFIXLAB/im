"use client";
import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/dialogs/dialog";
import { Field, Textarea, Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { runRpc } from "@/features/rpc/actions";

interface Props extends Omit<ButtonProps, "onClick"> {
  fn: string;
  args: Record<string, unknown>;
  /** When set, a dialog asks for a reason/value that is sent as this argument */
  promptArg?: string;
  promptLabel?: string;
  promptType?: "text" | "number" | "textarea";
  promptDefault?: string;
  confirm?: string;
  success?: string;
  revalidate?: string | string[];
  redirectTo?: string;
  children: ReactNode;
}

/** Button bound to an allow-listed database function. Shows loading, errors and success feedback. */
export function RpcButton({ fn, args, promptArg, promptLabel, promptType = "textarea", promptDefault = "", confirm, success, revalidate, redirectTo, children, ...btn }: Props) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(promptDefault);
  const toast = useToast();
  const router = useRouter();

  const exec = (extra: Record<string, unknown> = {}) =>
    start(async () => {
      const res = await runRpc(fn, { ...args, ...extra }, revalidate);
      if (!res.ok) { toast("error", res.error); return; }
      setOpen(false);
      if (success) toast("success", success);
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    });

  const onClick = () => {
    if (promptArg) { setOpen(true); return; }
    if (confirm && !window.confirm(confirm)) return;
    exec();
  };

  return (
    <>
      <Button {...btn} loading={pending && !open} onClick={onClick}>{children}</Button>
      {promptArg && (
        <Dialog open={open} onClose={() => setOpen(false)} title={children}
          footer={<>
            <Button variant="outline" block onClick={() => setOpen(false)}>ยกเลิก</Button>
            <Button block loading={pending} variant={btn.variant === "danger" ? "danger" : "primary"}
              disabled={promptType !== "number" && !value.trim()}
              onClick={() => exec({ [promptArg]: promptType === "number" ? Number(value) : value.trim() })}>ยืนยัน</Button>
          </>}>
          {confirm && <p className="mb-3 text-sm text-ink-muted">{confirm}</p>}
          <Field label={promptLabel ?? "เหตุผล"} required>
            {promptType === "textarea"
              ? <Textarea autoFocus value={value} maxLength={500} onChange={(e) => setValue(e.target.value)} />
              : <Input autoFocus type={promptType} value={value} onChange={(e) => setValue(e.target.value)} />}
          </Field>
        </Dialog>
      )}
    </>
  );
}
