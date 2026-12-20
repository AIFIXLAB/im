import { requireRole } from "@/lib/permissions/session";
import { PageHeader } from "@/components/common/page-header";
import { NotificationList } from "@/features/notifications/notification-list";
export const metadata = { title: "การแจ้งเตือน" };
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireRole("customer");
  const { page } = await searchParams;
  return <div className="p-4"><PageHeader title="การแจ้งเตือน" back="/customer" /><NotificationList path="/customer/notifications" page={Number(page ?? 1)} /></div>;
}
