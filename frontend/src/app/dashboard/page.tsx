"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ProtectedLayout } from "@/components/protected-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SeverityBadge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { DashboardStats } from "@/types";

function StatCard({ label, value, href }: { label: string; value: number | string; href: string }) {
  return (
    <Link href={href}>
      <Card className="h-full transition-colors hover:border-accent/50 hover:bg-muted/20">
        <CardContent className="p-5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className="mt-2 font-mono text-3xl font-semibold">{value}</p>
        </CardContent>
      </Card>
    </Link>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<DashboardStats>("/api/v1/dashboard")
      .then(setStats)
      .finally(() => setLoading(false));
  }, []);

  return (
    <ProtectedLayout>
      <div className="mb-8">
        <div className="scan-sweep h-px w-full mb-6" />
        <h1 className="font-mono text-xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Live overview of your programs, targets, and scan activity.
        </p>
      </div>

      {loading || !stats ? (
        <p className="font-mono text-sm text-muted-foreground">Loading stats…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <StatCard label="Programs" value={stats.total_programs} href="/programs" />
            <StatCard label="Targets" value={stats.total_targets} href="/programs" />
            <StatCard label="Total Jobs" value={stats.total_jobs} href="/history" />
            <StatCard label="Jobs Running" value={stats.jobs_running} href="/history" />
            <StatCard label="Findings" value={stats.total_findings} href="/history" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle>Severity Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {(["critical", "high", "medium", "low", "info"] as const).map((sev) => (
                  <div key={sev} className="flex items-center justify-between">
                    <SeverityBadge severity={sev} />
                    <span className="font-mono text-sm">{stats.severity_breakdown[sev]}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Recent Findings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {stats.recent_findings.length === 0 && (
                  <p className="text-sm text-muted-foreground">No findings yet — queue a job to get started.</p>
                )}
                {stats.recent_findings.map((f) => (
                  <div key={f.id} className="flex items-start justify-between gap-4 border-b border-border pb-3 last:border-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{f.title}</p>
                      <p className="truncate font-mono text-xs text-muted-foreground">{f.matched_at}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <SeverityBadge severity={f.severity} />
                      <span className="font-mono text-xs text-muted-foreground">{formatDate(f.created_at)}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="mt-6">
            <Link href="/programs" className="font-mono text-sm text-accent hover:underline">
              View all programs →
            </Link>
          </div>
        </>
      )}
    </ProtectedLayout>
  );
}
