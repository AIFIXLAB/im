import { getMerchant } from "@/features/merchant/context";
import { PageHeader } from "@/components/common/page-header";
import { NotificationList } from "@/features/notifications/notification-list";
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await getMerchant({ allowUnapproved: true });
  const { page } = await searchParams;
  return <div className="mx-auto max-w-2xl"><PageHeader title="การแจ้งเตือน" /><NotificationList path="/merchant/notifications" page={Number(page ?? 1)} /></div>;
}
