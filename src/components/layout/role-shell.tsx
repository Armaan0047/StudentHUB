"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCap, LogOut } from "lucide-react";
import { clearPwaCaches } from "@/components/pwa/pwa-register";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS, type AppRole } from "@/lib/auth/roles";
import { cn } from "@/lib/cn";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

export interface RoleShellProps {
  role: AppRole;
  userName: string;
  userEmail: string;
  subtitle?: string;
  navItems: NavItem[];
  children: React.ReactNode;
}

const roleBadgeVariant: Record<AppRole, "default" | "accent" | "success"> = {
  student: "default",
  teacher: "accent",
  admin: "success",
};

export function RoleShell({
  role,
  userName,
  userEmail,
  subtitle,
  navItems,
  children,
}: RoleShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-xl focus:bg-navy focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-[var(--shadow-elevated)]"
      >
        Skip to main content
      </a>

      {/* Top sticky bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={`/${role}`}
              className="flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-navy text-white transition-colors hover:bg-navy-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
              aria-label="PIET StudentHub Home"
            >
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-bold tracking-tight text-ink">
                  StudentHub
                </span>
                <Badge variant={roleBadgeVariant[role]}>
                  {ROLE_LABELS[role]}
                </Badge>
              </div>
              <p className="truncate text-xs text-muted">
                {subtitle ?? "PIET Jaipur • B.Tech 2nd Year"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-ink">{userName}</p>
              <p className="text-[11px] text-muted">{userEmail}</p>
            </div>
            <form
              action="/auth/sign-out"
              method="post"
              onSubmit={() => {
                void clearPwaCaches();
              }}
            >
              <Button
                type="submit"
                variant="outline"
                size="sm"
                aria-label="Sign out of StudentHub"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      {/* Main grid: Desktop sidebar + content */}
      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row lg:gap-8 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
        <aside
          aria-label="Portal navigation"
          className="hidden lg:block lg:w-60 lg:shrink-0"
        >
          <nav
            aria-label="Primary portal navigation"
            className="sticky top-22 space-y-1.5 rounded-2xl border border-border bg-surface p-3 shadow-[var(--shadow-card)]"
          >
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta",
                    isActive
                      ? "bg-navy text-white"
                      : "text-muted hover:bg-surface-subtle hover:text-ink",
                  )}
                >
                  <span aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 focus:outline-none"
        >
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation bar */}
      <nav
        aria-label="Mobile portal navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-around px-2 py-1.5">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta",
                  isActive
                    ? "text-navy bg-navy-soft"
                    : "text-muted hover:text-ink",
                )}
              >
                <span aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
