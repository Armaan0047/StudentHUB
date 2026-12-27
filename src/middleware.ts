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

export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const requiredRole = getRequiredRoleForPath(pathname);

  if (!hasSupabasePublicEnv()) {
    if (requiredRole) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("error", "missing_config");
      return NextResponse.redirect(loginUrl);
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
    return NextResponse.redirect(rejectUrl);
  }

  if (requiredRole) {
    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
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
      return NextResponse.redirect(loginUrl);
    }

    if (!canAccessRoute(profile.role, pathname)) {
      const unauthorizedUrl = new URL("/unauthorized", request.url);
      unauthorizedUrl.searchParams.set("expected", requiredRole);
      unauthorizedUrl.searchParams.set("home", getRoleHomePath(profile.role));
      return NextResponse.redirect(unauthorizedUrl);
    }
  }

  // Redirect already-signed-in institutional users away from /login (unless viewing an error)
  if (user && pathname === "/login" && !searchParams.has("error")) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.is_active && isAppRole(profile.role)) {
      return NextResponse.redirect(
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
