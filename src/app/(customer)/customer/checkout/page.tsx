import { requireRole } from "@/lib/permissions/session";
import { createClient } from "@/lib/supabase/server";
import { Checkout } from "@/features/customer/checkout";
import { isTestEnv } from "@/config/env";
export const metadata = { title: "ชำระเงิน" };
export default async function CheckoutPage() {
  const ctx = await requireRole("customer");
  const supabase = await createClient();
  const [{ data: addresses }, { data: settings }] = await Promise.all([
    supabase.from("customer_addresses").select("*").eq("user_id", ctx.userId).order("is_default", { ascending: false }),
    supabase.from("system_settings").select("key,value").in("key", ["allow_mock_payment", "cod_enabled"]),
  ]);
  const flag = (k: string) => settings?.find((s) => s.key === k)?.value === true;
  return <Checkout addresses={addresses ?? []} mockAllowed={flag("allow_mock_payment")} codAllowed={flag("cod_enabled")} testEnv={isTestEnv()} />;
}
