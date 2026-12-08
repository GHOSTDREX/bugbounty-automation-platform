"use client";

import { useEffect, useState } from "react";
import { Link2, Unlink, Download, RefreshCw, CheckCircle2 } from "lucide-react";
import { ProtectedLayout } from "@/components/protected-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { BugcrowdStatus, BugcrowdImportResult, BugcrowdSubmission } from "@/types";

const STATUS_COLOR: Record<string, string> = {
  resolved: "border-low/30 bg-low/15 text-low",
  triaged: "border-accent/30 bg-accent/15 text-accent",
  new: "border-info/30 bg-info/15 text-info",
  unresolved: "border-medium/30 bg-medium/15 text-medium",
  not_reproducible: "border-critical/30 bg-critical/15 text-critical",
  rejected: "border-critical/30 bg-critical/15 text-critical",
  informational: "border-muted-foreground/30 bg-muted-foreground/15 text-muted-foreground",
};

export default function IntegrationsPage() {
  const [status, setStatus] = useState<BugcrowdStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<BugcrowdImportResult | null>(null);

  const [submissions, setSubmissions] = useState<BugcrowdSubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [submissionsError, setSubmissionsError] = useState<string | null>(null);

  function loadStatus() {
    setLoading(true);
    api.get<BugcrowdStatus>("/api/v1/integrations/bugcrowd/status").then(setStatus).finally(() => setLoading(false));
  }

  useEffect(loadStatus, []);

  async function connect() {
    setConnecting(true);
    setError(null);
    try {
      await api.post<BugcrowdStatus>("/api/v1/integrations/bugcrowd/connect", { api_token: token });
      setToken("");
      loadStatus();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to connect.");
    } finally {
      setConnecting(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("Disconnect your Bugcrowd account? You can reconnect anytime with your token.")) return;
    try {
      await api.delete("/api/v1/integrations/bugcrowd/disconnect");
      setImportResult(null);
      setSubmissions([]);
      loadStatus();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to disconnect.");
    }
  }

  async function importScope() {
    setImporting(true);
    setError(null);
    setImportResult(null);
    try {
      const result = await api.post<BugcrowdImportResult>("/api/v1/integrations/bugcrowd/import");
      setImportResult(result);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Import failed.");
    } finally {
      setImporting(false);
    }
  }

  async function loadSubmissions() {
    setLoadingSubmissions(true);
    setSubmissionsError(null);
    try {
      const data = await api.get<BugcrowdSubmission[]>("/api/v1/integrations/bugcrowd/submissions?limit=25");
      setSubmissions(data);
    } catch (e) {
      setSubmissionsError(e instanceof ApiError ? e.message : "Failed to load submissions.");
    } finally {
      setLoadingSubmissions(false);
    }
  }

  return (
    <ProtectedLayout>
      <div className="mb-8">
        <h1 className="font-mono text-xl font-semibold tracking-tight">Integrations</h1>
        <p className="mt-1 text-sm text-muted-foreground">Connect your Bugcrowd account to import scope and track submissions.</p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Bugcrowd</CardTitle>
        </CardHeader>
        <CardContent className="p-5">
          {loading ? (
            <p className="text-sm text-muted-foreground">Checking connection…</p>
          ) : status?.connected ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-low">
                <CheckCircle2 className="h-4 w-4" />
                <span className="text-sm">Connected since {formatDate(status.connected_at)}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={importScope} disabled={importing}>
                  <Download className="h-3.5 w-3.5" /> {importing ? "Importing…" : "Import Scope"}
                </Button>
                <Button size="sm" variant="outline" onClick={loadSubmissions} disabled={loadingSubmissions}>
                  <RefreshCw className="h-3.5 w-3.5" /> {loadingSubmissions ? "Loading…" : "Load Submissions"}
                </Button>
                <Button size="sm" variant="destructive" onClick={disconnect}>
                  <Unlink className="h-3.5 w-3.5" /> Disconnect
                </Button>
              </div>

              {importResult && (
                <div className="rounded-md border border-border bg-muted/30 p-3 text-sm">
                  Found {importResult.programs_found} program(s) on Bugcrowd — imported{" "}
                  <strong>{importResult.programs_imported}</strong> new program(s) and{" "}
                  <strong>{importResult.targets_imported}</strong> new target(s).
                  {importResult.skipped_existing > 0 && (
                    <> Skipped {importResult.skipped_existing} program(s) that already existed.</>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Generate a personal API token from your Bugcrowd account — go to your profile picture (top right on
                bugcrowd.com) → <strong>API Credentials</strong> → Create credentials — then paste it below.
              </p>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <Label htmlFor="token">Bugcrowd API token</Label>
                  <Input
                    id="token"
                    type="password"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="gvnzkgmklo:..."
                    className="font-mono"
                  />
                </div>
                <Button onClick={connect} disabled={connecting || !token}>
                  <Link2 className="h-3.5 w-3.5" /> {connecting ? "Connecting…" : "Connect"}
                </Button>
              </div>
              {error && <p className="text-sm text-critical">{error}</p>}
            </div>
          )}
        </CardContent>
      </Card>

      {submissions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your Submissions</CardTitle>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Submitted</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {submissions.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="text-sm">{s.title}</TableCell>
                  <TableCell>
                    <Badge className={STATUS_COLOR[s.status] || "border-border text-muted-foreground"}>
                      {s.status.replace(/_/g, " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{s.severity ?? "—"}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {s.submitted_at ? formatDate(s.submitted_at) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      {submissionsError && <p className="mt-4 text-sm text-critical">{submissionsError}</p>}
    </ProtectedLayout>
  );
}
