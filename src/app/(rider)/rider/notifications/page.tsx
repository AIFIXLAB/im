import { getRider } from "@/features/rider/context";
import { PageHeader } from "@/components/common/page-header";
import { NotificationList } from "@/features/notifications/notification-list";
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await getRider({ allowUnapproved: true }); const { page } = await searchParams;
  return <div className="p-4"><PageHeader title="การแจ้งเตือน" back="/rider" /><NotificationList path="/rider/notifications" page={Number(page ?? 1)} /></div>;
}
