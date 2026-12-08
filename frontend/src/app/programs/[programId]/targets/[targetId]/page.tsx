"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Trash2, Radar as RadarIcon } from "lucide-react";
import { ProtectedLayout } from "@/components/protected-layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { FindingRow } from "@/components/finding-row";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { Job, Finding } from "@/types";

const ACTIVE_STATUSES = new Set(["queued", "running"]);

export default function TargetDetailPage() {
  const { programId, targetId } = useParams<{ programId: string; targetId: string }>();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [probing, setProbing] = useState(false);
  const [probeMessage, setProbeMessage] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    const data = await api.get<Job[]>(`/api/v1/jobs/target/${targetId}`);
    setJobs(data);
    setSelectedJobId((current) => current ?? (data.length > 0 ? data[0].id : null));
    return data;
  }, [targetId]);

  useEffect(() => {
    if (!targetId) return;
    setLoading(true);
    loadJobs().finally(() => setLoading(false));
  }, [targetId, loadJobs]);

  useEffect(() => {
    const interval = setInterval(() => {
      setJobs((current) => {
        const hasActive = current.some((j) => ACTIVE_STATUSES.has(j.status));
        if (hasActive) loadJobs();
        return current;
      });
    }, 3000);
    return () => clearInterval(interval);
  }, [loadJobs]);

  useEffect(() => {
    if (!selectedJobId) return;
    api.get<Finding[]>(`/api/v1/findings/job/${selectedJobId}`).then(setFindings);
  }, [selectedJobId]);

  useEffect(() => {
    if (!selectedJobId) return;
    const job = jobs.find((j) => j.id === selectedJobId);
    if (!job || !ACTIVE_STATUSES.has(job.status)) return;
    const interval = setInterval(() => {
      api.get<Finding[]>(`/api/v1/findings/job/${selectedJobId}`).then(setFindings);
    }, 3000);
    return () => clearInterval(interval);
  }, [selectedJobId, jobs]);

  async function deleteJob(e: React.MouseEvent, jobId: string, jobType: string) {
    e.stopPropagation();
    if (!window.confirm(`Delete this ${jobType} job and its findings? This can't be undone.`)) return;
    setDeleteError(null);
    setDeletingId(jobId);
    try {
      await api.delete(`/api/v1/jobs/${jobId}`);
      if (selectedJobId === jobId) setSelectedJobId(null);
      await loadJobs();
    } catch (e) {
      setDeleteError(e instanceof ApiError ? e.message : "Failed to delete job.");
    } finally {
      setDeletingId(null);
    }
  }

  async function probeDiscoveredSubdomains() {
    if (!selectedJob || selectedJob.job_type !== "subdomain_enum") return;
    const subdomainHosts = findings.filter((f) => f.finding_type === "subdomain").map((f) => f.matched_at);
    if (subdomainHosts.length === 0) {
      setProbeMessage("No subdomains discovered by this job to probe.");
      return;
    }
    setProbing(true);
    setProbeMessage(null);
    try {
      await api.post(`/api/v1/probe/bulk`, { target_id: targetId, hosts: subdomainHosts });
      setProbeMessage(`Probed ${subdomainHosts.length} subdomain(s) — check the new http_probe job below for results.`);
      await loadJobs();
    } catch (e) {
      setProbeMessage(e instanceof ApiError ? e.message : "Bulk probe failed.");
    } finally {
      setProbing(false);
    }
  }

  const selectedJob = jobs.find((j) => j.id === selectedJobId) ?? null;

  return (
    <ProtectedLayout>
      <div className="mb-8">
        <Link href={`/programs/${programId}`} className="font-mono text-xs text-muted-foreground hover:text-accent">
          ← Back to program
        </Link>
        <h1 className="mt-2 font-mono text-xl font-semibold tracking-tight">Scan History</h1>
        <p className="mt-1 text-xs text-muted-foreground">Updates automatically while a scan is running.</p>
        {deleteError && <p className="mt-2 text-sm text-critical">{deleteError}</p>}
      </div>

      {loading ? (
        <p className="font-mono text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="py-8 text-center text-sm text-muted-foreground">
                      No jobs run yet.
                    </TableCell>
                  </TableRow>
                )}
                {jobs.map((j) => (
                  <TableRow
                    key={j.id}
                    className={`group cursor-pointer ${selectedJobId === j.id ? "bg-muted/40" : ""}`}
                    onClick={() => setSelectedJobId(j.id)}
                  >
                    <TableCell>
                      <p className="font-mono text-xs">{j.job_type}</p>
                      <p className="text-[11px] text-muted-foreground">{formatDate(j.created_at)}</p>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={j.status} />
                    </TableCell>
                    <TableCell>
                      <button
                        onClick={(e) => deleteJob(e, j.id, j.job_type)}
                        disabled={deletingId === j.id || j.status === "running"}
                        className="text-muted-foreground opacity-0 transition-opacity hover:text-critical group-hover:opacity-100 disabled:opacity-30"
                        title={j.status === "running" ? "Can't delete a running job" : "Delete job"}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <Card className="lg:col-span-2">
            {selectedJob && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
                <div>
                  <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    Viewing findings for
                  </p>
                  <p className="font-mono text-sm">{selectedJob.job_type}</p>
                </div>
                <div className="flex items-center gap-3">
                  {selectedJob.job_type === "subdomain_enum" && selectedJob.status === "success" && (
                    <Button size="sm" variant="outline" onClick={probeDiscoveredSubdomains} disabled={probing}>
                      <RadarIcon className="h-3.5 w-3.5" /> {probing ? "Probing…" : "Probe discovered subdomains"}
                    </Button>
                  )}
                  <StatusBadge status={selectedJob.status} />
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatDate(selectedJob.started_at)}
                  </span>
                </div>
              </div>
            )}
            {probeMessage && (
              <p className="border-b border-border px-4 py-2 font-mono text-xs text-muted-foreground">{probeMessage}</p>
            )}
            {selectedJobId === null ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Select a job to view its findings.</p>
            ) : findings.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {selectedJob && ACTIVE_STATUSES.has(selectedJob.status)
                  ? "Scan in progress — findings will appear here as they're discovered."
                  : "No findings for this job."}
              </p>
            ) : (
              <div>
                {findings.map((f) => (
                  <FindingRow
                    key={f.id}
                    finding={f}
                    onUpdated={(updated) => setFindings((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))}
                  />
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </ProtectedLayout>
  );
}
