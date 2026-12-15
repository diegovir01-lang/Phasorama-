import type { SupabaseClient } from "@supabase/supabase-js";
import { paddleEnvironment, providerFor } from "./mode";

/**
 * The signed-in visitor's plan in this deployment's Paddle environment (ADR-029): public.current_plan_in, so a
 * sandbox subscription never grants Pro once real charges start. Until that function's migration has been run,
 * falls back to public.current_plan, which reads every subscription.
 */
export async function currentPlan(supabase: SupabaseClient): Promise<"free" | "pro"> {
  const provider = providerFor(paddleEnvironment(process.env));
  let result = await supabase.rpc("current_plan_in", { p_provider: provider });
  if (result.error?.code === "PGRST202") result = await supabase.rpc("current_plan");
  if (result.error) {
    console.error(`current plan failed: ${result.error.code}`);
    return "free";
  }
  return result.data === "pro" ? "pro" : "free";
}
