import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "./safe-redirect";
import { readSupabaseEnv } from "./supabase-env";

// Pages that anyone may open without signing in.
function isPublicPath(pathname: string) {
  return pathname === "/login" || pathname.startsWith("/auth/");
}

// A redirect is a brand new response, so the refreshed login cookies from the
// original response have to be copied across or the person gets signed out.
function redirectKeepingCookies(target: URL, original: NextResponse) {
  const redirect = NextResponse.redirect(target);

  original.cookies.getAll().forEach((cookie) => {
    redirect.cookies.set(cookie);
  });

  const cacheControl = original.headers.get("cache-control");
  if (cacheControl) {
    redirect.headers.set("cache-control", cacheControl);
  }

  return redirect;
}

// Runs on every request (see src/proxy.ts). It keeps the login cookies fresh,
// sends signed-out visitors to /login, and keeps signed-in people away from it.
export async function updateSession(request: NextRequest) {
  const env = readSupabaseEnv();

  if (!env) {
    // Better to fail closed with a clear message than to show saves to anyone.
    return new NextResponse(
      "Login isn't set up yet. Add the Supabase environment variables " +
        "(NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) " +
        "to this deployment. See .env.example.",
      {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      },
    );
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers?: Record<string, string>) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });

        if (headers) {
          Object.entries(headers).forEach(([header, headerValue]) => {
            response.headers.set(header, headerValue);
          });
        }
      },
    },
  });

  // Do not put any code between creating the client and this line: the check
  // below is what refreshes an expiring login.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  const { pathname, search, searchParams } = request.nextUrl;

  if (!signedIn && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";

    const wanted = pathname + search;
    if (wanted !== "/") {
      loginUrl.searchParams.set("next", wanted);
    }

    return redirectKeepingCookies(loginUrl, response);
  }

  if (signedIn && pathname === "/login") {
    const destination = new URL(
      safeNextPath(searchParams.get("next")),
      request.nextUrl.origin,
    );
    return redirectKeepingCookies(destination, response);
  }

  return response;
}
