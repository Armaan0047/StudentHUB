import { NextResponse, type NextRequest } from "next/server";
import { isAllowedCollegeEmail } from "@/lib/auth/domain";
import {
  canAccessRoute,
  getRoleHomePath,
  isAppRole,
} from "@/lib/auth/roles";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function getSafeNextPath(nextParam: string | null): string | null {
  if (
    !nextParam ||
    !nextParam.startsWith("/") ||
    nextParam.startsWith("//") ||
    nextParam.includes("\\") ||
    /[\r\n\0]/.test(nextParam)
  ) {
    return null;
  }
  return nextParam;
}

function redirectNoStore(url: string) {
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store, private");
  response.headers.set("Pragma", "no-cache");
  return response;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = getSafeNextPath(searchParams.get("next"));

  if (!hasSupabasePublicEnv()) {
    return redirectNoStore(`${origin}/login?error=missing_config`);
  }

  if (!code) {
    return redirectNoStore(`${origin}/login?error=auth_callback_failed`);
  }

  const supabase = await createSupabaseServerClient();
  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return redirectNoStore(`${origin}/login?error=auth_callback_failed`);
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    await supabase.auth.signOut();
    return redirectNoStore(`${origin}/login?error=auth_callback_failed`);
  }

  // Strict server-side domain enforcement (cannot be bypassed via OAuth hd hint)
  if (!isAllowedCollegeEmail(user.email)) {
    await supabase.auth.signOut();
    return redirectNoStore(`${origin}/login?error=invalid_domain`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active || !isAppRole(profile.role)) {
    await supabase.auth.signOut();
    return redirectNoStore(`${origin}/login?error=profile_unavailable`);
  }

  const destination =
    nextPath && canAccessRoute(profile.role, nextPath)
      ? nextPath
      : getRoleHomePath(profile.role);

  return redirectNoStore(`${origin}${destination}`);
}
