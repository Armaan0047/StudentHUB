"use client";

import * as React from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/state-feedback";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/auth/domain";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export interface GoogleSignInButtonProps {
  isConfigured: boolean;
  nextPath?: string;
}

export function GoogleSignInButton({
  isConfigured,
  nextPath,
}: GoogleSignInButtonProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  async function handleSignIn() {
    if (!isConfigured) {
      setErrorMessage(
        "Supabase environment variables are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local to enable Google OAuth.",
      );
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const origin = window.location.origin;
      const callbackUrl = new URL("/auth/callback", origin);
      if (
        nextPath &&
        nextPath.startsWith("/") &&
        !nextPath.startsWith("//") &&
        !nextPath.includes("\\") &&
        !/[\r\n\0]/.test(nextPath)
      ) {
        callbackUrl.searchParams.set("next", nextPath);
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: {
            hd: ALLOWED_EMAIL_DOMAIN,
            prompt: "select_account",
          },
        },
      });

      if (error) {
        setErrorMessage(error.message);
        setIsLoading(false);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to initiate Google sign-in. Please try again.",
      );
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="primary"
        size="lg"
        isLoading={isLoading}
        loadingLabel="Redirecting to Google..."
        onClick={handleSignIn}
        className="w-full justify-between"
      >
        <span className="flex items-center gap-2.5">
          <ShieldCheck className="h-4.5 w-4.5 text-terracotta-soft" aria-hidden="true" />
          <span>Sign in with @{ALLOWED_EMAIL_DOMAIN}</span>
        </span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Button>

      {errorMessage ? (
        <ErrorState
          title="Sign-in unavailable"
          description={errorMessage}
        />
      ) : null}
    </div>
  );
}
