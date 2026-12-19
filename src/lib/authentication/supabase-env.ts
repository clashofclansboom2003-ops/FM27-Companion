// Reads the two Supabase settings from the environment.
//
// The names must be written out in full (not looked up dynamically) so that
// Next.js can include them in the browser version of the site.

export type SupabaseEnv = {
  url: string;
  key: string;
};

/** Returns the settings, or null if either one is missing. */
export function readSupabaseEnv(): SupabaseEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return null;
  }

  return { url, key };
}

/** Returns the settings, or stops with a message that says what to fix. */
export function requireSupabaseEnv(): SupabaseEnv {
  const env = readSupabaseEnv();

  if (!env) {
    throw new Error(
      "Supabase is not set up yet. Add NEXT_PUBLIC_SUPABASE_URL and " +
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see .env.example).",
    );
  }

  return env;
}
