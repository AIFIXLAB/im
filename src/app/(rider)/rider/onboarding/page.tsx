import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { RiderApplicationForm } from "@/features/rider/application-form";
export const metadata = { title: "สมัครไรเดอร์" };
export default async function Onboarding() {
  const ctx = await getSession();
  if (!ctx) redirect("/login?next=/rider/onboarding");
  const supabase = await createClient();
  const { data: r } = await supabase.from("riders").select("*").eq("user_id", ctx.userId).maybeSingle();
  if (r?.verification_status === "approved") redirect("/rider");
  return (
    <div className="p-4">
      <PageHeader title="สมัครเป็นไรเดอร์ IM" subtitle="ใช้ฟรี · ค่ารอบเต็ม 5 บาท/กม. พร้อมค่ารอบขั้นต่ำ" />
      <RiderApplicationForm defaults={{ full_name: r?.full_name ?? ctx.profile.full_name, phone: r?.phone ?? ctx.profile.phone ?? "", address_line: r?.address_line ?? "",
        vehicle: r?.vehicle ?? "motorcycle", license_plate: r?.license_plate ?? "", payout_bank: r?.payout_bank ?? "", payout_account_name: r?.payout_account_name ?? "" }} />
    </div>
  );
}
