import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { MerchantApplicationForm } from "@/features/merchant/application-form";
export const metadata = { title: "สมัครร้านค้า" };
export default async function Onboarding() {
  const ctx = await getSession();
  if (!ctx) redirect("/login?next=/merchant/onboarding");
  const supabase = await createClient();
  const [{ data: existing }, { data: cats }, { data: zone }] = await Promise.all([
    supabase.from("restaurants").select("*").eq("owner_id", ctx.userId).limit(1).maybeSingle(),
    supabase.from("food_categories").select("id,name_th").eq("is_active", true).order("sort_order"),
    supabase.from("service_zones").select("center_lat,center_lng,name").eq("is_active", true).limit(1).maybeSingle(),
  ]);
  if (existing?.verification_status === "approved") redirect("/merchant");
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="สมัครเปิดร้านบน IM" subtitle="ไม่มี GP · ทดลองฟรี 30 วันหลังอนุมัติ · จากนั้น 399 บาท/เดือน" />
      <MerchantApplicationForm existing={existing} categories={cats ?? []} zone={zone} defaults={{ email: ctx.email ?? "", phone: ctx.profile.phone ?? "", owner: ctx.profile.full_name }} />
    </div>
  );
}
