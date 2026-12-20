import { getRider } from "@/features/rider/context";
import { PageHeader } from "@/components/common/page-header";
import { SupportCenter } from "@/features/support/support-center";
export default async function Page({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  await getRider({ allowUnapproved: true }); const { order } = await searchParams;
  return <div className="p-4"><PageHeader title="ติดต่อทีม IM" back="/rider/profile" /><SupportCenter role="rider" path="/rider/support" orderId={order} /></div>;
}
