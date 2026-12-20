import { notFound } from "next/navigation";
import { DemoProvider } from "@/demo/store";
import { DemoShell } from "@/demo/ui/shell";
import { demoEnabled } from "@/config/env";

export const metadata = { title: { default: "IM Demo", template: "%s | IM Demo" } };

/** Demo mode: runs fully in the browser — deployable on Vercel without Supabase */
export default function DemoLayout({ children }: { children: React.ReactNode }) {
  if (!demoEnabled()) notFound();
  return <DemoProvider><DemoShell>{children}</DemoShell></DemoProvider>;
}
