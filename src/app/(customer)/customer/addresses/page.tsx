import { requireRole } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { AddressManager } from "@/features/customer/address-manager";
export const metadata = { title: "ที่อยู่จัดส่ง" };
export default async function Addresses({ searchParams }: { searchParams: Promise<{ new?: string; back?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireRole("customer");
  const supabase = await createClient();
  const [{ data }, { data: zone }] = await Promise.all([
    supabase.from("customer_addresses").select("*").eq("user_id", ctx.userId).order("is_default", { ascending: false }).order("created_at"),
    supabase.from("service_zones").select("center_lat,center_lng").eq("is_active", true).limit(1).maybeSingle(),
  ]);
  const back = sp.back?.startsWith("/customer") ? sp.back : "/customer/profile";
  return (
    <div className="p-4">
      <PageHeader title="ที่อยู่จัดส่ง" back={back} />
      <AddressManager addresses={data ?? []} openNew={sp.new === "1"} fallback={{ lat: zone?.center_lat ?? 13.712, lng: zone?.center_lng ?? 100.406 }}
        contact={{ name: ctx.profile.full_name, phone: ctx.profile.phone ?? "" }} />
    </div>
  );
}
