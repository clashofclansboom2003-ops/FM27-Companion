import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/authentication/supabase-server";

// The "Sign out" button in the header posts here.
export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();

  // 303 turns the redirect into a normal page load after the POST.
  return NextResponse.redirect(new URL("/login", request.nextUrl.origin), {
    status: 303,
  });
}
