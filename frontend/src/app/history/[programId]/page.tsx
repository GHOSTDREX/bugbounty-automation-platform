"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { FileText } from "lucide-react";
import { ProtectedLayout } from "@/components/protected-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SeverityBadge, StatusBadge } from "@/components/ui/badge";
import { FindingRow } from "@/components/finding-row";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { Program, Target, Job, Finding, Severity, FindingStatus } from "@/types";

const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low", "info"];
const ACTIVE_STATUSES = new Set(["queued", "running"]);

export default function ProgramHistoryPage() {
  const { programId } = useParams<{ programId: string }>();
  const [program, setProgram] = useState<Program | null>(null);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [statusFilter, setStatusFilter] = useState<FindingStatus | "all">("all");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [targets] = await Promise.all([
      api.get<Target[]>(`/api/v1/programs/${programId}/targets`),
    ]);
    const jobLists = await Promise.all(
      targets.map((t) => api.get<Job[]>(`/api/v1/jobs/target/${t.id}`).catch(() => []))
    );
    setJobs(jobLists.flat());
  }, [programId]);

  useEffect(() => {
    if (!programId) return;
    setLoading(true);
    setError(null);

    api.get<Program>(`/api/v1/programs/${programId}`).then(setProgram).catch((e) => {
      setError(e instanceof ApiError ? `Couldn't load program: ${e.message}` : "Couldn't load program.");
    });

    api
      .get<Finding[]>(`/api/v1/findings/program/${programId}`)
      .then(setFindings)
      .catch((e) => setError((prev) => prev ?? (e instanceof ApiError ? `Couldn't load findings: ${e.message}` : "Couldn't load findings.")))
      .finally(() => setLoading(false));

    loadAll();
  }, [programId, loadAll]);

  // Poll job statuses while anything is active, so the progress strip updates live.
  useEffect(() => {
    const interval = setInterval(() => {
      setJobs((current) => {
        if (current.some((j) => ACTIVE_STATUSES.has(j.status))) {
          loadAll();
          api.get<Finding[]>(`/api/v1/findings/program/${programId}`).then(setFindings).catch(() => {});
        }
        return current;
      });
    }, 4000);
    return () => clearInterval(interval);
  }, [loadAll, programId]);

  const counts = SEVERITY_ORDER.reduce<Record<Severity, number>>((acc, sev) => {
    acc[sev] = findings.filter((f) => f.severity === sev).length;
    return acc;
  }, {} as Record<Severity, number>);

  const sorted = [...findings].sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)
  );

  const running = jobs.filter((j) => j.status === "running").length;
  const queued = jobs.filter((j) => j.status === "queued").length;
  const success = jobs.filter((j) => j.status === "success").length;
  const failed = jobs.filter((j) => j.status === "failed").length;

  return (
    <ProtectedLayout>
      <div className="mb-8">
        <Link href="/history" className="font-mono text-xs text-muted-foreground hover:text-accent">
          ← History
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-mono text-xl font-semibold tracking-tight">
            {program?.name ?? (error ? "Error" : "Loading…")}
          </h1>
          {program && (
            <Link href={`/history/${programId}/report`}>
              <Button size="sm">
                <FileText className="h-3.5 w-3.5" /> Generate Report
              </Button>
            </Link>
          )}
        </div>
      </div>

      {error && (
        <Card className="mb-6 border-critical/30">
          <CardContent className="p-5 text-sm text-critical">{error}</CardContent>
        </Card>
      )}

      {loading ? (
        <p className="font-mono text-sm text-muted-foreground">Loading…</p>
      ) : !error && (
        <>
          {(running > 0 || queued > 0) && (
            <Card className="mb-6 border-accent/30">
              <CardContent className="flex flex-wrap items-center gap-4 p-4">
                <span className="flex items-center gap-2">
                  <StatusBadge status="running" /> <span className="font-mono text-sm">{running} running</span>
                </span>
                <span className="flex items-center gap-2">
                  <StatusBadge status="queued" /> <span className="font-mono text-sm">{queued} queued</span>
                </span>
                <span className="flex items-center gap-2">
                  <StatusBadge status="success" /> <span className="font-mono text-sm">{success} done</span>
                </span>
                {failed > 0 && (
                  <span className="flex items-center gap-2">
                    <StatusBadge status="failed" /> <span className="font-mono text-sm">{failed} failed</span>
                  </span>
                )}
                <span className="ml-auto font-mono text-xs text-muted-foreground">Updating automatically…</span>
              </CardContent>
            </Card>
          )}

          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Severity Summary</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              {SEVERITY_ORDER.map((sev) => (
                <div key={sev} className="text-center">
                  <p className="font-mono text-2xl font-semibold">{counts[sev]}</p>
                  <SeverityBadge severity={sev} />
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground">Filter:</span>
            {(["all", "new", "triaged", "reported", "resolved", "false_positive"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                  statusFilter === s ? "bg-accent/15 text-accent" : "text-muted-foreground hover:bg-muted/40"
                }`}
              >
                {s.replace("_", " ")}
              </button>
            ))}
          </div>

          <Card>
            {sorted.filter((f) => statusFilter === "all" || f.status === statusFilter).length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No findings match this filter.</p>
            ) : (
              <div>
                {sorted
                  .filter((f) => statusFilter === "all" || f.status === statusFilter)
                  .map((f) => (
                    <FindingRow
                      key={f.id}
                      finding={f}
                      onUpdated={(updated) => setFindings((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))}
                    />
                  ))}
              </div>
            )}
          </Card>
        </>
      )}
    </ProtectedLayout>
  );
}
