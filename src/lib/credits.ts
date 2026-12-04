import type { SupabaseClient } from "@supabase/supabase-js";

export const LOW_BALANCE_THRESHOLD = 10;

export async function getCreditBalance(
  supabase: SupabaseClient,
  userId: string,
): Promise<number> {
  const { data, error } = await supabase
    .from("credit_balances")
    .select("balance")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return data?.balance ?? 0;
}
