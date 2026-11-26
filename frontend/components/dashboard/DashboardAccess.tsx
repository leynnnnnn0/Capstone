"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { hasRole } from "@/features/auth/current-user-api";
import { useCurrentUser } from "@/hooks/use-current-user";
import { FormPageSkeleton } from "@/components/ui/page-skeletons";

export default function DashboardAccess({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, loading } = useCurrentUser();

  if (loading) return <FormPageSkeleton />;
  const isSystemPage = ["/dashboard/users", "/dashboard/audits", "/dashboard/database"].some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
  const isOverview = pathname === "/dashboard" || pathname === "/dashboard/" || pathname === "/dashboard/settings";
  if ((hasRole(user, "admin") && !isOverview && !isSystemPage) || (!hasRole(user, "admin") && isSystemPage)) {
    return <p className="text-sm text-muted-foreground">You don’t have access to this page.</p>;
  }
  return children;
}
