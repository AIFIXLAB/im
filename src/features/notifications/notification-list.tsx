import Link from "next/link";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/common/states";
import { Pagination } from "@/components/tables/pagination";
import { MarkAllRead } from "./mark-all-read";
import { dateTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

/** Notification Center (spec Part 13) — shared by every role */
export async function NotificationList({ path, page = 1 }: { path: string; page?: number }) {
  const supabase = await createClient();
  const size = 20;
  const { data, count } = await supabase.from("notifications").select("*", { count: "exact" })
    .order("created_at", { ascending: false }).range((page - 1) * size, page * size - 1);
  const unread = data?.some((n) => !n.read_at);
  return (
    <div>
      {unread && <div className="mb-3 text-right"><MarkAllRead path={path} /></div>}
      {!data?.length ? <EmptyState icon={<Bell className="h-7 w-7" />} title="ยังไม่มีการแจ้งเตือน" /> : (
        <ul className="space-y-2">
          {data.map((n) => {
            const body = (
              <div className={cn("rounded-2xl border bg-white p-3 shadow-card", n.read_at ? "border-line" : "border-brand/30 bg-brand-light/40")}>
                <div className="flex items-start gap-2">
                  {!n.read_at && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />}
                  <div className="flex-1"><p className="font-medium">{n.title}</p>{n.body && <p className="text-sm text-ink-muted">{n.body}</p>}
                    <p className="mt-1 text-xs text-ink-soft">{dateTime(n.created_at)}</p></div>
                </div>
              </div>
            );
            return <li key={n.id}>{n.link ? <Link href={n.link}>{body}</Link> : body}</li>;
          })}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} pageSize={size} href={(p) => `${path}?page=${p}`} />
    </div>
  );
}
