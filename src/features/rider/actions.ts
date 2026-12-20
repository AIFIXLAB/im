"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/utils/errors";
import { riderApplicationSchema } from "@/lib/validations/schemas";

export async function submitRiderApplication(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = riderApplicationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  // only the last 4 digits of the account number are stored (the DB function truncates it)
  const { error } = await supabase.rpc("rider_submit_application", { p: parsed.data });
  if (error) return { ok: false, error: errorMessage(error) };
  await supabase.rpc("switch_active_role", { p_role: "rider" });
  revalidatePath("/rider", "layout");
  return { ok: true };
}
