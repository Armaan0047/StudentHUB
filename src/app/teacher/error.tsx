"use client";

import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/state-feedback";

export default function TeacherPortalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="py-4">
      <ErrorState
        title="Something went wrong loading the faculty portal"
        description="We ran into an unexpected error while loading your PIET teaching workspace. Please try again."
        action={
          <Button variant="outline" size="sm" onClick={reset}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Try again
          </Button>
        }
      />
    </div>
  );
}
