import Link from "next/link";
import { ArrowLeft, GraduationCap } from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ErrorState, SuccessState } from "@/components/ui/state-feedback";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";

interface LoginPageProps {
  searchParams: Promise<{
    error?: string;
    next?: string;
    signed_out?: string;
  }>;
}

const ERROR_COPY: Record<string, { title: string; description: string }> = {
  invalid_domain: {
    title: "Institutional @poornima.org account required",
    description:
      "Your sign-in attempt was rejected because the selected account does not belong to the @poornima.org domain. Please choose your official PIET Google account.",
  },
  missing_config: {
    title: "Supabase configuration required",
    description:
      "Environment variables NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set before signing in to role-protected portals.",
  },
  profile_unavailable: {
    title: "Account profile unavailable",
    description:
      "Your institutional profile could not be verified or is currently inactive. Contact the PIET StudentHub administrator.",
  },
  auth_callback_failed: {
    title: "Authentication did not complete",
    description:
      "We could not exchange your Google OAuth session. Please try signing in again with your @poornima.org account.",
  },
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const isConfigured = hasSupabasePublicEnv();
  const errorInfo = params.error ? ERROR_COPY[params.error] : undefined;

  return (
    <div className="flex min-h-dvh flex-col justify-center bg-canvas px-4 py-10 sm:px-6">
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-md space-y-5 focus:outline-none"
      >
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-xs font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to StudentHub overview
        </Link>

        <Card className="shadow-[var(--shadow-elevated)]">
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-white">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </div>
              <Badge variant="accent">PIET Jaipur</Badge>
            </div>
            <div>
              <CardTitle>Institutional Sign In</CardTitle>
              <CardDescription className="mt-1">
                Use your official <strong>@poornima.org</strong> Google account
                to access your Student, Faculty, or Admin portal.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {params.signed_out === "1" ? (
              <SuccessState
                title="Signed out"
                description="Your StudentHub session has been closed cleanly."
              />
            ) : null}

            {errorInfo ? (
              <ErrorState
                title={errorInfo.title}
                description={errorInfo.description}
              />
            ) : null}

            <GoogleSignInButton
              isConfigured={isConfigured}
              nextPath={params.next}
            />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
