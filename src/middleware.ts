import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAllowedCollegeEmail } from "@/lib/auth/domain";
import {
  canAccessRoute,
  getRequiredRoleForPath,
  getRoleHomePath,
  isAppRole,
} from "@/lib/auth/roles";
import type { Database } from "@/lib/supabase/database.types";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";

function redirectNoStore(url: URL) {
  const res = NextResponse.redirect(url);
  res.headers.set("Cache-Control", "no-store, private");
  res.headers.set("Pragma", "no-cache");
  return res;
}

export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const requiredRole = getRequiredRoleForPath(pathname);

  if (!hasSupabasePublicEnv()) {
    if (requiredRole) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("error", "missing_config");
      return redirectNoStore(loginUrl);
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: Array<{
            name: string;
            value: string;
            options?: CookieOptions;
          }>,
        ) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Defense-in-depth: reject any authenticated session whose email is not @poornima.org
  if (user && !isAllowedCollegeEmail(user.email)) {
    await supabase.auth.signOut();
    const rejectUrl = new URL("/login", request.url);
    rejectUrl.searchParams.set("error", "invalid_domain");
    return redirectNoStore(rejectUrl);
  }

  if (requiredRole) {
    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return redirectNoStore(loginUrl);
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || !profile.is_active || !isAppRole(profile.role)) {
      await supabase.auth.signOut();
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("error", "profile_unavailable");
      return redirectNoStore(loginUrl);
    }

    if (!canAccessRoute(profile.role, pathname)) {
      const unauthorizedUrl = new URL("/unauthorized", request.url);
      unauthorizedUrl.searchParams.set("expected", requiredRole);
      unauthorizedUrl.searchParams.set("home", getRoleHomePath(profile.role));
      return redirectNoStore(unauthorizedUrl);
    }

    response.headers.set("Cache-Control", "no-store, private");
    response.headers.set("Pragma", "no-cache");
  }

  // Redirect already-signed-in institutional users away from /login (unless viewing an error)
  if (user && pathname === "/login" && !searchParams.has("error")) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.is_active && isAppRole(profile.role)) {
      return redirectNoStore(
        new URL(getRoleHomePath(profile.role), request.url),
      );
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|offline|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
