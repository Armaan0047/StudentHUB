import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isAppRole, ROLE_LABELS } from "@/lib/auth/roles";

interface UnauthorizedPageProps {
  searchParams: Promise<{
    expected?: string;
    home?: string;
  }>;
}

export default async function UnauthorizedPage({
  searchParams,
}: UnauthorizedPageProps) {
  const params = await searchParams;
  const safeHome =
    params.home &&
    (params.home === "/student" ||
      params.home === "/teacher" ||
      params.home === "/admin")
      ? params.home
      : "/";
  const safeExpected = isAppRole(params.expected)
    ? ROLE_LABELS[params.expected]
    : "elevated";

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10">
      <Card className="w-full max-w-md shadow-[var(--shadow-elevated)]">
        <CardHeader>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger-soft text-danger">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <CardTitle className="mt-2">Access Restricted</CardTitle>
          <CardDescription>
            This portal area requires{" "}
            <strong>{safeExpected}</strong> permissions. Your
            account role does not grant access to this route.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row">
          <Link
            href={safeHome}
            className="inline-flex h-10.5 flex-1 items-center justify-center rounded-xl bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-hover"
          >
            Go to your portal
          </Link>
          <form action="/auth/sign-out" method="post" className="flex-1">
            <Button type="submit" variant="outline" className="w-full">
              Sign out
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
