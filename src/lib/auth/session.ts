import "server-only";

import { redirect } from "next/navigation";
import { isAllowedCollegeEmail } from "@/lib/auth/domain";
import { getRoleHomePath, type AppRole } from "@/lib/auth/roles";
import type { Database } from "@/lib/supabase/database.types";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type UserProfile = Database["public"]["Tables"]["profiles"]["Row"];

export interface AuthenticatedContext {
  userId: string;
  email: string;
  profile: UserProfile;
}

/**
 * Loads the verified `@poornima.org` user and profile for Server Components.
 * Redirects to `/login` or `/unauthorized` if authentication, domain, or role fails.
 */
export async function requireRoleContext(
  requiredRole: AppRole,
): Promise<AuthenticatedContext> {
  if (!hasSupabasePublicEnv()) {
    redirect("/login?error=missing_config");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedCollegeEmail(user.email)) {
    redirect("/login?error=invalid_domain");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    redirect("/login?error=profile_unavailable");
  }

  if (profile.role !== requiredRole) {
    redirect(`/unauthorized?expected=${requiredRole}&home=${encodeURIComponent(getRoleHomePath(profile.role))}`);
  }

  return {
    userId: user.id,
    email: user.email!,
    profile,
  };
}
