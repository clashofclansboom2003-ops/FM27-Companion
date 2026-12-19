import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/authentication/safe-redirect";
import { createSupabaseServerClient } from "@/lib/authentication/supabase-server";

// Google (and the confirmation link in a sign-up email) send people back here
// with a one-time code. We swap the code for a real login, then forward them on.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  return NextResponse.redirect(new URL("/login?error=callback", origin));
}
