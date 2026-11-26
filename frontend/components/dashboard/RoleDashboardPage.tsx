"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import AdminDashboardPage, { AdminDashboardSkeleton } from "@/components/dashboard/AdminDashboardPage";
import SystemDashboardPage from "@/components/dashboard/SystemDashboardPage";
import WorkerDashboardPage from "@/components/dashboard/WorkerDashboardPage";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { fetchCurrentUser, primaryRole } from "@/features/auth/current-user-api";
import type { User } from "@/types/user";

export default function RoleDashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCurrentUser()
      .then((response) => setUser(response.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <AdminDashboardSkeleton />;
  }

  const role = primaryRole(user);

  if (role === "admin") return <SystemDashboardPage firstName={user?.first_name} />;
  if (role === "owner") return <AdminDashboardPage firstName={user?.first_name} />;
  if (role === "staff") return <WorkerDashboardPage user={user} />;

  return <CustomerFallbackDashboard />;
}

function CustomerFallbackDashboard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Customer Account</CardTitle>
        <CardDescription>Customer accounts use the customer portal.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild>
          <Link href="/account">Go to Customer Dashboard</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

