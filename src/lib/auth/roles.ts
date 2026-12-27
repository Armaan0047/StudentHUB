export const APP_ROLES = ["student", "teacher", "admin"] as const;

export type AppRole = (typeof APP_ROLES)[number];

export const ROLE_LABELS: Record<AppRole, string> = {
  student: "Student",
  teacher: "Faculty",
  admin: "Administrator",
};

export const ROLE_HOME_PATHS: Record<AppRole, string> = {
  student: "/student",
  teacher: "/teacher",
  admin: "/admin",
};

export function isAppRole(value: unknown): value is AppRole {
  return (
    typeof value === "string" &&
    (APP_ROLES as readonly string[]).includes(value)
  );
}

export function getRoleHomePath(role: AppRole): string {
  return ROLE_HOME_PATHS[role];
}

/**
 * Returns the required role for a protected route prefix, or `null` if the
 * pathname is not role-scoped.
 */
export function getRequiredRoleForPath(pathname: string): AppRole | null {
  if (pathname === "/student" || pathname.startsWith("/student/")) {
    return "student";
  }
  if (pathname === "/teacher" || pathname.startsWith("/teacher/")) {
    return "teacher";
  }
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return "admin";
  }
  return null;
}

/**
 * Checks whether a user with `userRole` is allowed to access `pathname`.
 * Role portals are strictly scoped so each persona only enters their portal.
 */
export function canAccessRoute(
  userRole: AppRole | null | undefined,
  pathname: string,
): boolean {
  const requiredRole = getRequiredRoleForPath(pathname);
  if (!requiredRole) {
    return true;
  }
  if (!userRole) {
    return false;
  }
  return userRole === requiredRole;
}
