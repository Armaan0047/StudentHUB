import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALLOWED_STATIC_EXACT_PATHS,
  ALLOWED_STATIC_PREFIXES,
  FORBIDDEN_PATH_PREFIXES,
  STATIC_CACHE_VERSION,
  STATIC_PRECACHE_URLS,
} from "@/lib/pwa/cache-policy";

const REPO_ROOT = process.cwd();

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relativePath), "utf8");
}

function collectSourceFiles(dirPath: string): string[] {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const results: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (
      entry.isFile() &&
      (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx"))
    ) {
      results.push(fullPath);
    }
  }

  return results;
}

function extractStringArrayFromSw(source: string, constName: string): string[] {
  const regex = new RegExp(`const\\s+${constName}\\s*=\\s*\\[([\\s\\S]*?)\\];`);
  const match = regex.exec(source);
  expect(match, `Expected ${constName} array in public/sw.js`).not.toBeNull();
  const body = match?.[1] ?? "";

  const values: string[] = [];
  const tokenRegex = /"([^"]+)"|([A-Z_]+)/g;
  let tokenMatch: RegExpExecArray | null;
  while ((tokenMatch = tokenRegex.exec(body)) !== null) {
    const literal = tokenMatch[1];
    const identifier = tokenMatch[2];
    if (literal !== undefined) {
      values.push(literal);
    } else if (identifier === "OFFLINE_URL") {
      values.push("/offline");
    }
  }
  return values;
}

describe("Stage 6 Security & Contract Invariants", () => {
  describe("PWA Service Worker parity with cache-policy.ts", () => {
    const swSource = readRepoFile("public/sw.js");

    it("keeps cache version, precache URLs, forbidden prefixes, and static allowlists in exact sync", () => {
      expect(swSource).toContain(
        `const STATIC_CACHE_VERSION = "${STATIC_CACHE_VERSION}";`,
      );

      const swPrecache = extractStringArrayFromSw(
        swSource,
        "STATIC_PRECACHE_URLS",
      );
      expect(swPrecache).toEqual([...STATIC_PRECACHE_URLS]);

      const swForbidden = extractStringArrayFromSw(
        swSource,
        "FORBIDDEN_PATH_PREFIXES",
      );
      expect(swForbidden).toEqual([...FORBIDDEN_PATH_PREFIXES]);

      const swAllowedPrefixes = extractStringArrayFromSw(
        swSource,
        "ALLOWED_STATIC_PREFIXES",
      );
      expect(swAllowedPrefixes).toEqual([...ALLOWED_STATIC_PREFIXES]);

      const exactSetMatch =
        /const\s+ALLOWED_STATIC_EXACT_PATHS\s*=\s*new\s+Set\(\[([\s\S]*?)\]\);/.exec(
          swSource,
        );
      expect(exactSetMatch).not.toBeNull();
      const exactBody = exactSetMatch?.[1] ?? "";
      const exactPaths: string[] = [];
      const tokenRegex = /"([^"]+)"|([A-Z_]+)/g;
      let tokenMatch: RegExpExecArray | null;
      while ((tokenMatch = tokenRegex.exec(exactBody)) !== null) {
        if (tokenMatch[1] !== undefined) {
          exactPaths.push(tokenMatch[1]);
        } else if (tokenMatch[2] === "OFFLINE_URL") {
          exactPaths.push("/offline");
        }
      }
      expect(new Set(exactPaths)).toEqual(ALLOWED_STATIC_EXACT_PATHS);
    });

    it("enforces non-caching for Supabase hosts, auth/RSC headers, /sw.js, and private/no-store responses", () => {
      expect(swSource).toContain('".supabase.co"');
      expect(swSource).toContain('request.headers.has("authorization")');
      expect(swSource).toContain('request.headers.has("next-action")');
      expect(swSource).toContain('request.headers.has("rsc")');
      expect(swSource).toContain('parsedUrl.searchParams.has("_rsc")');
      expect(swSource).toContain('pathname === "/sw.js"');
      expect(swSource).toContain('cacheControl.includes("no-store")');
      expect(swSource).toContain('cacheControl.includes("private")');
      expect(swSource).toContain('response.headers.has("set-cookie")');
    });
  });

  describe("Strict server-only isolation of SUPABASE_SERVICE_ROLE_KEY", () => {
    it("guards src/lib/supabase/admin.ts with import 'server-only'", () => {
      const adminSource = readRepoFile("src/lib/supabase/admin.ts");
      expect(adminSource.trimStart().startsWith('import "server-only";')).toBe(
        true,
      );
      expect(adminSource).toContain("process.env.SUPABASE_SERVICE_ROLE_KEY");
      expect(adminSource).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY");
    });

    it("ensures no client component imports admin.ts or references SUPABASE_SERVICE_ROLE_KEY", () => {
      const allSrcFiles = collectSourceFiles(path.join(REPO_ROOT, "src"));
      expect(allSrcFiles.length).toBeGreaterThan(20);

      for (const filePath of allSrcFiles) {
        const relative = path.relative(REPO_ROOT, filePath);
        const content = fs.readFileSync(filePath, "utf8");

        // Never allow a public-prefixed service role key anywhere in non-test source
        if (!relative.includes("__tests__") && !relative.endsWith(".test.ts")) {
          expect(
            content,
            `Forbidden NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY in ${relative}`,
          ).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY");
        }

        const isClientComponent =
          /^\s*["']use client["'];?/m.test(content);
        if (isClientComponent) {
          expect(
            content,
            `Client component ${relative} must never import supabase/admin`,
          ).not.toMatch(/supabase\/admin/);
          expect(
            content,
            `Client component ${relative} must never reference SUPABASE_SERVICE_ROLE_KEY`,
          ).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
        }
      }
    });
  });

  describe(".env.example contract & secret hygiene", () => {
    const envExample = readRepoFile(".env.example");

    it("documents all required environment variables without real secrets", () => {
      expect(envExample).toMatch(/^NEXT_PUBLIC_APP_URL=/m);
      expect(envExample).toMatch(/^NEXT_PUBLIC_SUPABASE_URL=/m);
      expect(envExample).toMatch(/^NEXT_PUBLIC_SUPABASE_ANON_KEY=/m);
      expect(envExample).toMatch(/^SUPABASE_SERVICE_ROLE_KEY=/m);
      expect(envExample).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY");

      // Must not contain real JWT tokens (eyJ...) or real Supabase project URLs
      expect(envExample).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}\./);
      expect(envExample).toContain("your-project-ref.supabase.co");
      expect(envExample).toContain("your-supabase-anon-key");
      expect(envExample).toContain("your-supabase-service-role-key");
    });
  });

  describe("SQL migrations: RLS on all 10 tables, private storage, domain & escalation guards", () => {
    const initialSchema = readRepoFile(
      "supabase/migrations/20260101000001_initial_schema.sql",
    );
    const rlsAndStorage = readRepoFile(
      "supabase/migrations/20260101000002_rls_and_storage.sql",
    );

    it("enables ROW LEVEL SECURITY on all 10 application tables", () => {
      const requiredTables = [
        "semesters",
        "sections",
        "subjects",
        "profiles",
        "teacher_subject_sections",
        "assignments",
        "lab_experiments",
        "attachments",
        "student_task_progress",
        "submissions",
      ] as const;

      for (const table of requiredTables) {
        expect(
          rlsAndStorage,
          `Missing ENABLE ROW LEVEL SECURITY for public.${table}`,
        ).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
      }
    });

    it("configures academic-materials storage bucket as private (public = false)", () => {
      expect(rlsAndStorage).toMatch(
        /INSERT INTO storage\.buckets[\s\S]*?'academic-materials'[\s\S]*?false,/,
      );
      expect(rlsAndStorage).toContain("public = false,");
      expect(rlsAndStorage).toContain("ON storage.objects FOR SELECT");
      expect(rlsAndStorage).toContain("ON storage.objects FOR INSERT");
      expect(rlsAndStorage).toContain("ON storage.objects FOR UPDATE");
      expect(rlsAndStorage).toContain("ON storage.objects FOR DELETE");
    });

    it("enforces @poornima.org trigger, default student provisioning, and anti-privilege-escalation guard", () => {
      expect(initialSchema).toContain(
        "CREATE OR REPLACE FUNCTION public.is_poornima_email(input_email text)",
      );
      expect(initialSchema).toContain(
        "CREATE OR REPLACE FUNCTION public.enforce_poornima_auth_user()",
      );
      expect(initialSchema).toContain(
        "CREATE TRIGGER trg_auth_users_enforce_poornima",
      );
      expect(initialSchema).toContain(
        "CREATE OR REPLACE FUNCTION public.handle_new_user()",
      );
      expect(initialSchema).toContain(
        "VALUES (NEW.id, lower(trim(NEW.email)), derived_name, 'student')",
      );
      expect(initialSchema).toContain(
        "CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()",
      );
      expect(initialSchema).toContain(
        "CREATE TRIGGER trg_profiles_prevent_escalation",
      );
    });
  });

  describe("Phase 2 security remediation migration invariants", () => {
    const remediation = readRepoFile(
      "supabase/migrations/20260101000003_security_remediation.sql",
    );

    it("enforces ON DELETE RESTRICT, marks integrity, admin self-lockout, attachment consistency, atomic semesters, and privacy-preserving progress RPC", () => {
      expect(remediation).toContain("ON DELETE RESTRICT");
      expect(remediation).toContain(
        "CREATE OR REPLACE FUNCTION public.enforce_submission_marks_integrity()",
      );
      expect(remediation).toContain(
        "CREATE TRIGGER trg_submissions_enforce_marks_integrity",
      );
      expect(remediation).toContain(
        "CREATE OR REPLACE FUNCTION public.prevent_assignment_max_marks_below_existing()",
      );
      expect(remediation).toContain(
        "CREATE OR REPLACE FUNCTION public.prevent_lab_max_marks_below_existing()",
      );
      expect(remediation).toContain("Self-lockout protection");
      expect(remediation).toContain("last active administrator");
      expect(remediation).toContain(
        "CREATE TRIGGER trg_profiles_prevent_admin_delete_lockout",
      );
      expect(remediation).toContain(
        "CREATE OR REPLACE FUNCTION public.enforce_attachment_consistency()",
      );
      expect(remediation).toContain(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_semesters_single_active",
      );
      expect(remediation).toContain(
        "CREATE OR REPLACE FUNCTION public.set_active_semester_atomic(p_semester_id uuid)",
      );
      expect(remediation).toContain(
        "CREATE OR REPLACE FUNCTION public.create_semester_atomic(",
      );
      expect(remediation).toContain(
        "CREATE OR REPLACE FUNCTION public.update_semester_atomic(",
      );
      expect(remediation).toContain(
        "CREATE OR REPLACE FUNCTION public.get_teacher_progress_summary(",
      );
      // Must NOT expose raw student_task_progress rows to teachers
      expect(remediation).not.toMatch(
        /CREATE POLICY\s+.*progress.*teacher/i,
      );
    });
  });

  describe("supabase/seed.sql contract: exactly 4 B.Tech 2nd-year sections & strictly synthetic data", () => {
    const seedSql = readRepoFile("supabase/seed.sql");

    it("defines exactly 4 sections: Section A — CS, Section B — CS, Section C — CS, Section D — CS(R)", () => {
      const sectionsBlockMatch =
        /INSERT INTO public\.sections[\s\S]*?VALUES([\s\S]*?)ON CONFLICT/i.exec(
          seedSql,
        );
      expect(sectionsBlockMatch).not.toBeNull();
      const valuesBlock = sectionsBlockMatch?.[1] ?? "";

      const rowMatches = [
        ...valuesBlock.matchAll(
          /\(\s*'[^']+'\s*,\s*'[^']+'\s*,\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*(?:true|false)\s*\)/g,
        ),
      ];

      expect(rowMatches).toHaveLength(4);
      const displayNames = rowMatches.map((m) => m[3]);
      expect(displayNames).toEqual([
        "Section A — CS",
        "Section B — CS",
        "Section C — CS",
        "Section D — CS(R)",
      ]);
    });

    it("contains only synthetic @poornima.org email addresses and synthetic roll numbers", () => {
      const emailMatches = [
        ...seedSql.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g),
      ].map((m) => m[0].toLowerCase());

      expect(emailMatches.length).toBeGreaterThan(0);
      for (const email of emailMatches) {
        expect(email).toMatch(/@poornima\.org$/);
        expect(email).toContain("synth");
      }

      const rollMatches = [
        ...seedSql.matchAll(/roll_number\s*=\s*'([^']+)'/g),
      ].map((m) => m[1] ?? "");
      expect(rollMatches.length).toBe(4);
      for (const roll of rollMatches) {
        expect(roll.startsWith("SYNTH")).toBe(true);
      }
    });
  });
});
