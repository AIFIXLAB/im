import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions/session";
import { RiderNav } from "@/components/navigation/rider-nav";
import { TestModeBar } from "@/components/common/test-mode-bar";
export default async function RiderLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getSession();
  if (!ctx) redirect("/login?next=/rider");
  return <div className="mx-auto min-h-screen max-w-md bg-surface pb-24"><TestModeBar />{children}<RiderNav /></div>;
}
