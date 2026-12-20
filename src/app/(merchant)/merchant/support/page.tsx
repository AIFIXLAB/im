import { getMerchant } from "@/features/merchant/context";
import { PageHeader } from "@/components/common/page-header";
import { SupportCenter } from "@/features/support/support-center";
export const metadata = { title: "ติดต่อทีม IM" };
export default async function Page({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  await getMerchant({ allowUnapproved: true });
  const { order } = await searchParams;
  return <div className="mx-auto max-w-2xl"><PageHeader title="ติดต่อทีม IM" /><SupportCenter role="merchant" path="/merchant/support" orderId={order} /></div>;
}
