import { describe, expect, it } from "vitest";
import {
  canAccessRoute,
  getRequiredRoleForPath,
  getRoleHomePath,
  isAppRole,
} from "@/lib/auth/roles";

describe("role and route authorization helpers", () => {
  it("validates supported application roles", () => {
    expect(isAppRole("student")).toBe(true);
    expect(isAppRole("teacher")).toBe(true);
    expect(isAppRole("admin")).toBe(true);
    expect(isAppRole("superadmin")).toBe(false);
    expect(isAppRole("")).toBe(false);
    expect(isAppRole(null)).toBe(false);
  });

  it("maps each role to its dedicated portal home path", () => {
    expect(getRoleHomePath("student")).toBe("/student");
    expect(getRoleHomePath("teacher")).toBe("/teacher");
    expect(getRoleHomePath("admin")).toBe("/admin");
  });

  it("identifies required roles for protected route prefixes", () => {
    expect(getRequiredRoleForPath("/student")).toBe("student");
    expect(getRequiredRoleForPath("/student/assignments/123")).toBe("student");
    expect(getRequiredRoleForPath("/teacher")).toBe("teacher");
    expect(getRequiredRoleForPath("/teacher/submissions")).toBe("teacher");
    expect(getRequiredRoleForPath("/admin")).toBe("admin");
    expect(getRequiredRoleForPath("/admin/sections")).toBe("admin");
    expect(getRequiredRoleForPath("/")).toBeNull();
    expect(getRequiredRoleForPath("/login")).toBeNull();
    expect(getRequiredRoleForPath("/unauthorized")).toBeNull();
    expect(getRequiredRoleForPath("/students-info")).toBeNull();
  });

  it("enforces strict role isolation on protected portals", () => {
    expect(canAccessRoute("student", "/student")).toBe(true);
    expect(canAccessRoute("student", "/student/labs")).toBe(true);
    expect(canAccessRoute("student", "/teacher")).toBe(false);
    expect(canAccessRoute("student", "/admin")).toBe(false);

    expect(canAccessRoute("teacher", "/teacher")).toBe(true);
    expect(canAccessRoute("teacher", "/student")).toBe(false);
    expect(canAccessRoute("teacher", "/admin")).toBe(false);

    expect(canAccessRoute("admin", "/admin")).toBe(true);
    expect(canAccessRoute("admin", "/student")).toBe(false);
    expect(canAccessRoute("admin", "/teacher")).toBe(false);

    expect(canAccessRoute(null, "/student")).toBe(false);
    expect(canAccessRoute(null, "/")).toBe(true);
    expect(canAccessRoute(undefined, "/login")).toBe(true);
  });
});
