import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { requireSupabaseEnv } from "./supabase-env";

// The Supabase connection used on the server (pages, route handlers). It reads
// and writes the login cookies so the server knows who is signed in.
export async function createSupabaseServerClient() {
  const { url, key } = requireSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components can't write cookies. That is fine: the proxy
          // (src/proxy.ts) refreshes the login cookies on every request.
        }
      },
    },
  });
}
