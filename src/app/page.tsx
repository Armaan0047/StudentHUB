import Link from "next/link";
import {
  BookOpen,
  FileLock2,
  FlaskConical,
  GraduationCap,
  ShieldCheck,
  Users,
} from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";

const SECOND_YEAR_SECTIONS = [
  { code: "Section A", branch: "CS" },
  { code: "Section B", branch: "CS" },
  { code: "Section C", branch: "CS" },
  { code: "Section D", branch: "CS(R)" },
] as const;

const PILLARS = [
  {
    title: "Assignments & Lab Manuals",
    description:
      "Subject-wise assignments and numbered lab experiments scoped strictly to your section, with clear deadlines and instructions.",
    icon: FlaskConical,
  },
  {
    title: "Personal Progress & Faculty Verification",
    description:
      "Students track personal completion independently while faculty verify submissions, record marks, and add official remarks.",
    icon: BookOpen,
  },
  {
    title: "Private Academic Materials",
    description:
      "PDFs and lecture reference photos are stored in private institutional storage and served only through time-limited signed URLs.",
    icon: FileLock2,
  },
] as const;

export default function HomePage() {
  const isConfigured = hasSupabasePublicEnv();

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-xl focus:bg-navy focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-[var(--shadow-elevated)]"
      >
        Skip to main content
      </a>

      {/* Top institutional bar */}
      <header className="border-b border-border bg-surface/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy text-white">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-ink">
                StudentHub
              </p>
              <p className="text-[11px] font-medium text-muted">
                PIET Jaipur • Dept. of Computer Science
              </p>
            </div>
          </div>

          <Link
            href="/login"
            className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold text-navy underline-offset-4 hover:underline"
          >
            Institutional Sign In
          </Link>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 py-10 focus:outline-none sm:px-6 sm:py-14 lg:px-8"
      >
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Editorial Academic Hero */}
          <section className="space-y-6 lg:col-span-7">
            <div className="inline-flex flex-wrap items-center gap-2">
              <Badge variant="accent">PIET Jaipur</Badge>
              <Badge variant="outline">B.Tech 2nd Year • Semesters 3 &amp; 4</Badge>
            </div>

            <div className="space-y-4">
              <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-5xl sm:leading-[1.12]">
                One structured academic workspace for assignments, labs, and
                faculty verification.
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-muted">
                Built for Poornima Institute of Engineering &amp; Technology,
                Jaipur. Access section-scoped coursework, track your own
                completion, and view verified faculty evaluations — exclusively
                with your{" "}
                <span className="font-semibold text-ink">@poornima.org</span>{" "}
                account.
              </p>
            </div>

            {/* Active 4-section roster */}
            <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-terracotta" aria-hidden="true" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
                    Configured B.Tech 2nd Year Sections
                  </h2>
                </div>
                <Badge variant="default">4 Sections</Badge>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {SECOND_YEAR_SECTIONS.map((sec) => (
                  <div
                    key={sec.code}
                    className="rounded-xl border border-border bg-canvas px-3 py-2.5"
                  >
                    <p className="text-xs font-bold text-ink">{sec.code}</p>
                    <p className="text-[11px] font-medium text-muted">
                      {sec.branch}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Sign-In Card */}
          <section className="lg:col-span-5">
            <Card className="shadow-[var(--shadow-elevated)]">
              <CardHeader className="border-b border-border bg-surface-subtle/40 rounded-t-2xl">
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    className="h-4.5 w-4.5 text-navy"
                    aria-hidden="true"
                  />
                  <span className="text-xs font-bold uppercase tracking-wider text-navy">
                    Institutional Access
                  </span>
                </div>
                <CardTitle className="mt-1">Sign in to StudentHub</CardTitle>
                <CardDescription>
                  Authenticate with your official PIET Google Workspace account
                  ending in <strong>@poornima.org</strong>. Your portal
                  (Student, Faculty, or Admin) is assigned automatically from
                  your verified profile.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-6">
                <GoogleSignInButton isConfigured={isConfigured} />

                <div className="rounded-xl border border-border bg-canvas px-4 py-3 text-xs leading-relaxed text-muted">
                  <p className="font-semibold text-ink">
                    Domain &amp; Privacy Notice
                  </p>
                  <p className="mt-1">
                    Personal Gmail and external accounts are rejected on the
                    server and at the database layer. Uploaded academic PDFs and
                    photos are never publicly accessible.
                  </p>
                </div>
              </CardContent>
            </Card>
          </section>
        </div>

        {/* Core Pillars */}
        <section className="mt-14 grid gap-5 md:grid-cols-3">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Card key={pillar.title}>
                <CardHeader>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-soft text-navy">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <CardTitle className="mt-2 text-base">
                    {pillar.title}
                  </CardTitle>
                  <CardDescription>{pillar.description}</CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </section>
      </main>
    </div>
  );
}
