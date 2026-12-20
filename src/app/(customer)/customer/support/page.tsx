import { requireRole } from "@/lib/permissions/session";
import { PageHeader } from "@/components/common/page-header";
import { SupportCenter } from "@/features/support/support-center";
export const metadata = { title: "ช่วยเหลือ" };
export default async function Page({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  await requireRole("customer");
  const { order } = await searchParams;
  return <div className="p-4"><PageHeader title="ศูนย์ช่วยเหลือ" back="/customer/profile" /><SupportCenter role="customer" path="/customer/support" orderId={order} /></div>;
}
