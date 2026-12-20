import { requireRole } from "@/lib/permissions/session";
import { CustomerNav } from "@/components/navigation/customer-nav";
import { TestModeBar } from "@/components/common/test-mode-bar";

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  await requireRole("customer");
  return (
    <div className="mx-auto min-h-screen max-w-md bg-surface pb-24 md:max-w-2xl">
      <TestModeBar />
      {children}
      <CustomerNav />
    </div>
  );
}
