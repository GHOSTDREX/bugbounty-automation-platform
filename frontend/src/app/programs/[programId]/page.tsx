"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Plus, Upload, Radar, Zap, Trash2 } from "lucide-react";
import { ProtectedLayout } from "@/components/protected-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { api, ApiError } from "@/lib/api";
import type { Program, Target, JobType, Job } from "@/types";

const JOB_TYPES: { value: JobType; label: string }[] = [
  { value: "subdomain_enum", label: "Subdomain Enum (Subfinder)" },
  { value: "http_probe", label: "HTTP Probe (HTTPX)" },
  { value: "crawl", label: "Crawl (Katana)" },
  { value: "vuln_scan", label: "Vuln Scan (Nuclei)" },
  { value: "port_scan", label: "Port Scan (Naabu)" },
  { value: "content_discovery", label: "Content Discovery (ffuf)" },
  { value: "full_recon", label: "Full Recon Pipeline" },
];

export default function ProgramDetailPage() {
  const { programId } = useParams<{ programId: string }>();
  const [program, setProgram] = useState<Program | null>(null);
  const [targets, setTargets] = useState<Target[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAdd, setShowAdd] = useState(false);
  const [newTarget, setNewTarget] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [bulkLines, setBulkLines] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busyTargetId, setBusyTargetId] = useState<string | null>(null);
  const [jobMessage, setJobMessage] = useState<string | null>(null);

  const [runningAssessment, setRunningAssessment] = useState(false);
  const [assessmentMessage, setAssessmentMessage] = useState<string | null>(null);

  function load() {
    setLoading(true);
    Promise.all([
      api.get<Program>(`/api/v1/programs/${programId}`),
      api.get<Target[]>(`/api/v1/programs/${programId}/targets`),
    ])
      .then(([p, t]) => {
        setProgram(p);
        setTargets(t);
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    if (programId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [programId]);

  async function addTarget(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.post<Target>(`/api/v1/programs/${programId}/targets`, { value: newTarget });
      setNewTarget("");
      setShowAdd(false);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to add target.");
    }
  }

  async function bulkImport(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.post<Target[]>(`/api/v1/programs/${programId}/targets/bulk-import`, { raw_lines: bulkLines });
      setBulkLines("");
      setShowBulk(false);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Bulk import failed.");
    }
  }

  async function deleteTarget(targetId: string, value: string) {
    if (!window.confirm(`Delete target "${value}"? This also deletes its scan history and findings.`)) return;
    try {
      await api.delete(`/api/v1/programs/${programId}/targets/${targetId}`);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to delete target.");
    }
  }

  async function queueJob(targetId: string, jobType: JobType) {
    setBusyTargetId(targetId);
    setJobMessage(null);
    try {
      await api.post("/api/v1/jobs", { target_id: targetId, job_type: jobType });
      setJobMessage("Job queued successfully.");
    } catch (e) {
      setJobMessage(e instanceof ApiError ? e.message : "Failed to queue job.");
    } finally {
      setBusyTargetId(null);
    }
  }

  async function runFullAssessment() {
    setRunningAssessment(true);
    setAssessmentMessage(null);
    try {
      const jobs = await api.post<Job[]>(`/api/v1/programs/${programId}/run-full-assessment`, {});
      setAssessmentMessage(
        jobs.length > 0
          ? `Queued full recon on ${jobs.length} target(s). Check History for live status.`
          : "Nothing to queue — every in-scope target already has a scan running, or there are no in-scope targets."
      );
    } catch (e) {
      setAssessmentMessage(e instanceof ApiError ? e.message : "Failed to start assessment.");
    } finally {
      setRunningAssessment(false);
    }
  }

  if (loading || !program) {
    return (
      <ProtectedLayout>
        <p className="font-mono text-sm text-muted-foreground">Loading…</p>
      </ProtectedLayout>
    );
  }

  return (
    <ProtectedLayout>
      <div className="mb-8">
        <Link href="/programs" className="font-mono text-xs text-muted-foreground hover:text-accent">
          ← Programs
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-mono text-xl font-semibold tracking-tight">{program.name}</h1>
            {program.platform && <p className="mt-1 text-sm text-muted-foreground">{program.platform}</p>}
          </div>
          <Button onClick={runFullAssessment} disabled={runningAssessment}>
            <Zap className="h-3.5 w-3.5" /> {runningAssessment ? "Starting…" : "Run Full Assessment"}
          </Button>
        </div>
        {assessmentMessage && (
          <p className="mt-2 font-mono text-xs text-muted-foreground">{assessmentMessage}</p>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => { setShowAdd((v) => !v); setShowBulk(false); }}>
          <Plus className="h-3.5 w-3.5" /> Add Target
        </Button>
        <Button size="sm" variant="outline" onClick={() => { setShowBulk((v) => !v); setShowAdd(false); }}>
          <Upload className="h-3.5 w-3.5" /> Bulk Import
        </Button>
        {jobMessage && <span className="font-mono text-xs text-muted-foreground">{jobMessage}</span>}
      </div>

      {showAdd && (
        <Card className="mb-4">
          <CardContent className="pt-6">
            <form onSubmit={addTarget} className="flex items-end gap-3">
              <div className="flex-1">
                <Label htmlFor="value">Target (domain, wildcard, IP, or URL)</Label>
                <Input id="value" required value={newTarget} onChange={(e) => setNewTarget(e.target.value)} placeholder="example.com" />
              </div>
              <Button type="submit">Add</Button>
            </form>
            {error && <p className="mt-2 text-sm text-critical">{error}</p>}
          </CardContent>
        </Card>
      )}

      {showBulk && (
        <Card className="mb-4">
          <CardContent className="pt-6">
            <form onSubmit={bulkImport}>
              <Label htmlFor="bulk">One target per line (domain / *.wildcard / IP / URL)</Label>
              <textarea
                id="bulk"
                required
                rows={6}
                value={bulkLines}
                onChange={(e) => setBulkLines(e.target.value)}
                placeholder={"example.com\n*.example.com\napi.example.com"}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-mono text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
              <Button type="submit" className="mt-3">Import</Button>
            </form>
            {error && <p className="mt-2 text-sm text-critical">{error}</p>}
          </CardContent>
        </Card>
      )}

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Target</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Scope</TableHead>
              <TableHead>Queue Job</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {targets.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                  No targets yet — add one above to get started.
                </TableCell>
              </TableRow>
            )}
            {targets.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="font-mono">{t.value}</TableCell>
                <TableCell>
                  <Badge className="border-border text-muted-foreground">{t.type}</Badge>
                </TableCell>
                <TableCell>
                  {t.in_scope ? (
                    <Badge className="border-low/30 bg-low/15 text-low">in scope</Badge>
                  ) : (
                    <Badge className="border-muted-foreground/30 bg-muted-foreground/15 text-muted-foreground">out of scope</Badge>
                  )}
                </TableCell>
                <TableCell>
                  <select
                    className="h-8 rounded-md border border-border bg-background px-2 text-xs font-mono text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    disabled={busyTargetId === t.id || !t.in_scope}
                    defaultValue=""
                    onChange={(e) => {
                      const v = e.target.value as JobType;
                      if (v) queueJob(t.id, v);
                      e.target.value = "";
                    }}
                  >
                    <option value="" disabled>
                      {busyTargetId === t.id ? "Queuing…" : "Run scan…"}
                    </option>
                    {JOB_TYPES.map((jt) => (
                      <option key={jt.value} value={jt.value}>
                        {jt.label}
                      </option>
                    ))}
                  </select>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Link href={`/programs/${programId}/targets/${t.id}`} className="font-mono text-xs text-accent hover:underline inline-flex items-center gap-1">
                      <Radar className="h-3 w-3" /> History
                    </Link>
                    <button
                      onClick={() => deleteTarget(t.id, t.value)}
                      className="text-muted-foreground hover:text-critical"
                      title="Delete target"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </ProtectedLayout>
  );
}
