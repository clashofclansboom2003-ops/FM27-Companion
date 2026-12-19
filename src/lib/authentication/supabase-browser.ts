import { createBrowserClient } from "@supabase/ssr";
import { requireSupabaseEnv } from "./supabase-env";

// The Supabase connection used inside the browser (for example when you tap
// "Continue with Google" or sign in with an email and password).
export function createSupabaseBrowserClient() {
  const { url, key } = requireSupabaseEnv();
  return createBrowserClient(url, key);
}
