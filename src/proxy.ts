import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/authentication/update-session";

// Next.js 16 calls this file "proxy" (older versions called it "middleware").
// It sits in front of every page, so nobody can open a page without signing in.
// It has to live in src/, next to the app folder, or Next.js ignores it.
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Everything except Next.js internals and image files.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
