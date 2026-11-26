"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Database, ShieldCheck, Users } from "lucide-react";

import AdminSummaryCard from "@/components/admin/AdminSummaryCard";
import AuditEventBadge from "@/components/admin-audits/AuditEventBadge";
import { fetchAdminUsers } from "@/features/admin-users/admin-user-api";
import { fetchAudits } from "@/features/audits/audit-api";
import type { AuditRecord } from "@/features/audits/types";
import { fetchDatabaseBackupCount } from "@/features/database/database-api";

export default function SystemDashboardPage({ firstName }: { firstName?: string }) {
  const [users, setUsers] = useState<number | null>(null);
  const [audits, setAudits] = useState<AuditRecord[] | null>(null);
  const [auditTotal, setAuditTotal] = useState<number | null>(null);
  const [snapshotCount, setSnapshotCount] = useState<number | null>(null);

  useEffect(() => {
    fetchAdminUsers({ per_page: "1" }).then((result) => setUsers(result.meta?.total ?? result.data.length)).catch(() => setUsers(null));
    fetchDatabaseBackupCount().then((result) => setSnapshotCount(result.count)).catch(() => setSnapshotCount(null));
    fetchAudits({ per_page: 8 }).then((result) => {
      setAudits(result.data);
      setAuditTotal(result.meta.total);
    }).catch(() => setAudits(null));
  }, []);

  return (
    <div className="space-y-8">
      <header className="border-b pb-7">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-4xl">{firstName ? `Welcome, ${firstName}` : "System overview"}</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">Manage accounts and monitor system activity.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/dashboard/users"><AdminSummaryCard label="Users" value={users ?? "—"} icon={Users} description="Manage user accounts" /></Link>
        <Link href="/dashboard/audits"><AdminSummaryCard label="Audit records" value={auditTotal ?? "—"} icon={ShieldCheck} description="Review system activity" /></Link>
        <Link href="/dashboard/database"><AdminSummaryCard label="Database" value={snapshotCount ?? "—"} icon={Database} description="Saved snapshots" /></Link>
      </div>

      <section className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Recent activity</h2>
          <Link href="/dashboard/audits" className="text-sm font-medium text-primary hover:underline">View audit log</Link>
        </div>
        {audits === null ? <p className="mt-5 text-sm text-muted-foreground">Activity is unavailable or still loading.</p> : audits.length === 0 ? <p className="mt-5 text-sm text-muted-foreground">No recent activity.</p> : (
          <ul className="mt-4 divide-y">
            {audits.map((audit) => (
              <li key={audit.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="flex min-w-0 flex-wrap items-center gap-2"><AuditEventBadge event={audit.event} /><span>{audit.auditable_type} #{audit.auditable_id}</span><span className="text-muted-foreground">by {audit.user?.name ?? "System"}</span></div>
                <time className="text-muted-foreground" dateTime={audit.created_at}>{new Date(audit.created_at).toLocaleString()}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
