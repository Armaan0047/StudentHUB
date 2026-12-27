import { describe, expect, it } from "vitest";
import {
  ALLOWED_EMAIL_DOMAIN,
  isAllowedCollegeEmail,
  normalizeEmail,
} from "@/lib/auth/domain";

describe("@poornima.org domain validation", () => {
  it("exposes poornima.org as the institutional domain", () => {
    expect(ALLOWED_EMAIL_DOMAIN).toBe("poornima.org");
  });

  it("accepts valid @poornima.org addresses regardless of case or surrounding whitespace", () => {
    expect(isAllowedCollegeEmail("student.synth.a01@poornima.org")).toBe(true);
    expect(isAllowedCollegeEmail("FACULTY.SYNTH1@POORNIMA.ORG")).toBe(true);
    expect(isAllowedCollegeEmail("  admin.synth@Poornima.Org  ")).toBe(true);
    expect(isAllowedCollegeEmail("2024pietcs001@poornima.org")).toBe(true);
  });

  it("rejects personal, external, subdomain, and lookalike email domains", () => {
    expect(isAllowedCollegeEmail("student@gmail.com")).toBe(false);
    expect(isAllowedCollegeEmail("student@poornima.edu.in")).toBe(false);
    expect(isAllowedCollegeEmail("student@sub.poornima.org")).toBe(false);
    expect(isAllowedCollegeEmail("student@notpoornima.org")).toBe(false);
    expect(isAllowedCollegeEmail("student@poornima.org.evil.com")).toBe(false);
    expect(isAllowedCollegeEmail("student@poornima.org@evil.com")).toBe(false);
  });

  it("rejects empty, null, undefined, and malformed email inputs", () => {
    expect(isAllowedCollegeEmail("")).toBe(false);
    expect(isAllowedCollegeEmail("   ")).toBe(false);
    expect(isAllowedCollegeEmail(null)).toBe(false);
    expect(isAllowedCollegeEmail(undefined)).toBe(false);
    expect(isAllowedCollegeEmail("@poornima.org")).toBe(false);
    expect(isAllowedCollegeEmail(".student@poornima.org")).toBe(false);
    expect(isAllowedCollegeEmail("student.@poornima.org")).toBe(false);
    expect(isAllowedCollegeEmail("stu..dent@poornima.org")).toBe(false);
    expect(isAllowedCollegeEmail("stu dent@poornima.org")).toBe(false);
  });

  it("normalizes email casing and whitespace consistently", () => {
    expect(normalizeEmail("  Student.A01@POORNIMA.ORG ")).toBe(
      "student.a01@poornima.org",
    );
    expect(normalizeEmail(null)).toBe("");
  });
});
