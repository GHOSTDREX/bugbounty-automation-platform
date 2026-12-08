"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Printer } from "lucide-react";
import { ProtectedLayout } from "@/components/protected-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { Program, Finding, Severity } from "@/types";

const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low", "info"];

const SEVERITY_COLOR: Record<Severity, string> = {
  critical: "#c0152f",
  high: "#c2540a",
  medium: "#8a6d00",
  low: "#0e7a6e",
  info: "#5b6b76",
};

/** Generic, tool-agnostic remediation guidance. Not a substitute for manual triage. */
function getRemediation(f: Finding): string {
  if (f.finding_type === "subdomain") {
    return "Informational. Confirm this subdomain is intentionally published and inventoried as a known asset. If it is unused or unmaintained, decommission it and remove its DNS record to reduce attack surface.";
  }
  if (f.finding_type === "live_host") {
    if (f.title.includes("[404]")) {
      return "Host responds but the tested path returns 404. Confirm this is expected routing behavior; no vulnerability is implied by this finding alone.";
    }
    return "Confirm this host is intended to be publicly reachable and is included in your asset inventory. Review the detected technology stack for outdated components and ensure all software is patched to a current, supported version.";
  }
  if (f.finding_type === "endpoint") {
    return "Review this endpoint for proper authentication, authorization, input validation, and rate limiting. Confirm it does not expose functionality or data beyond what is intended for its access level.";
  }
  switch (f.severity) {
    case "critical":
      return "Immediate remediation recommended. Patch, reconfigure, or restrict access to the affected system until a fix is deployed and verified.";
    case "high":
      return "High priority. Remediate within a short, defined SLA and validate the fix with a re-scan before closing.";
    case "medium":
      return "Schedule remediation in an upcoming maintenance window and validate with a re-scan.";
    default:
      return "Low risk. Remediate as time permits and monitor for escalation.";
  }
}

/** Collapse repeated detections of the same issue on the same asset into one row, keeping the latest. */
function dedupe(findings: Finding[]): Finding[] {
  const latest = new Map<string, Finding>();
  for (const f of findings) {
    const key = `${f.finding_type}|${f.title}|${f.matched_at}`;
    const existing = latest.get(key);
    if (!existing || new Date(f.created_at) > new Date(existing.created_at)) {
      latest.set(key, f);
    }
  }
  return Array.from(latest.values());
}

export default function ReportPage() {
  const { programId } = useParams<{ programId: string }>();
  const [program, setProgram] = useState<Program | null>(null);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!programId) return;
    setLoading(true);
    setError(null);

    api.get<Program>(`/api/v1/programs/${programId}`).then(setProgram).catch((e) => {
      setError(e instanceof ApiError ? `Couldn't load program (${e.status}): ${e.message}` : "Couldn't load program.");
    });

    api
      .get<Finding[]>(`/api/v1/findings/program/${programId}`)
      .then((data) => setFindings(dedupe(data)))
      .catch((e) => {
        setError((prev) => prev ?? (e instanceof ApiError ? `Couldn't load findings (${e.status}): ${e.message}` : "Couldn't load findings."));
      })
      .finally(() => setLoading(false));
  }, [programId]);

  const counts = SEVERITY_ORDER.reduce<Record<Severity, number>>((acc, sev) => {
    acc[sev] = findings.filter((f) => f.severity === sev).length;
    return acc;
  }, {} as Record<Severity, number>);

  const sorted = [...findings].sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)
  );

  const uniqueHosts = new Set(findings.map((f) => f.matched_at)).size;

  return (
    <ProtectedLayout>
      <div className="no-print mb-6 flex items-center justify-between">
        <Link href={`/history/${programId}`} className="font-mono text-xs text-muted-foreground hover:text-accent">
          ← Back
        </Link>
        {program && (
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print / Save as PDF
          </Button>
        )}
      </div>

      {error && (
        <Card className="no-print mb-6 border-critical/30">
          <CardContent className="p-5 text-sm text-critical">{error}</CardContent>
        </Card>
      )}

      {loading ? (
        <p className="no-print font-mono text-sm text-muted-foreground">Loading…</p>
      ) : !program ? null : (
        <div
          className="mx-auto max-w-3xl bg-white text-black"
          style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
        >
          {/* Cover */}
          <div style={{ borderBottom: "3px solid #111", paddingBottom: 24, marginBottom: 32 }}>
            <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, letterSpacing: "0.1em", color: "#666", textTransform: "uppercase", margin: 0 }}>
              Security Assessment Report
            </p>
            <h1 style={{ fontSize: 30, fontWeight: 700, margin: "8px 0 4px" }}>{program.name}</h1>
            <p style={{ fontSize: 14, color: "#444", margin: 0 }}>
              {program.platform && <>Platform: {program.platform} &nbsp;·&nbsp; </>}
              {program.target_count} in-scope target{program.target_count === 1 ? "" : "s"}
            </p>
            <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: "#888", marginTop: 12 }}>
              Generated {formatDate(new Date().toISOString())}
            </p>
          </div>

          {/* Executive summary */}
          <section style={{ marginBottom: 36 }}>
            <h2 style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: "#333", borderBottom: "1px solid #ddd", paddingBottom: 6, marginBottom: 16 }}>
              Executive Summary
            </h2>
            <p style={{ fontSize: 14, lineHeight: 1.6, color: "#222", marginBottom: 16 }}>
              This assessment identified <strong>{findings.length}</strong> unique finding{findings.length === 1 ? "" : "s"} across{" "}
              <strong>{uniqueHosts}</strong> distinct asset{uniqueHosts === 1 ? "" : "s"} within the {program.name} program scope.
              Findings are automated detections from Subfinder, HTTPX, Katana, and Nuclei and should be manually verified
              before remediation or submission.
            </p>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                <tr>
                  {SEVERITY_ORDER.map((sev) => (
                    <td key={sev} style={{ textAlign: "center", padding: "10px 4px", border: "1px solid #ddd" }}>
                      <div style={{ fontSize: 22, fontWeight: 700, color: SEVERITY_COLOR[sev] }}>{counts[sev]}</div>
                      <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.05em", color: "#555" }}>
                        {sev}
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </section>

          {/* Findings detail */}
          <section>
            <h2 style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: "#333", borderBottom: "1px solid #ddd", paddingBottom: 6, marginBottom: 16 }}>
              Findings Detail
            </h2>
            {sorted.length === 0 ? (
              <p style={{ fontSize: 14, color: "#666" }}>No findings recorded for this program.</p>
            ) : (
              sorted.map((f, i) => (
                <div
                  key={f.id}
                  style={{
                    marginBottom: 22,
                    paddingBottom: 18,
                    borderBottom: i === sorted.length - 1 ? "none" : "1px solid #e5e5e5",
                    breakInside: "avoid",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                    <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, flex: 1 }}>{f.title}</h3>
                    <span
                      style={{
                        flexShrink: 0,
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: "0.05em",
                        textTransform: "uppercase",
                        color: SEVERITY_COLOR[f.severity],
                        border: `1px solid ${SEVERITY_COLOR[f.severity]}`,
                        borderRadius: 3,
                        padding: "2px 8px",
                      }}
                    >
                      {f.severity}
                    </span>
                  </div>
                  <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: "#666", margin: "4px 0" }}>
                    {f.matched_at}
                  </p>
                  {f.description && (
                    <p style={{ fontSize: 13, color: "#333", lineHeight: 1.5, margin: "8px 0" }}>{f.description}</p>
                  )}
                  <div style={{ background: "#f6f6f4", borderLeft: "3px solid #999", padding: "8px 12px", marginTop: 10 }}>
                    <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.05em", color: "#555", margin: "0 0 4px" }}>
                      Recommended Action
                    </p>
                    <p style={{ fontSize: 12.5, color: "#222", lineHeight: 1.5, margin: 0 }}>{getRemediation(f)}</p>
                  </div>
                  <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: "#999", marginTop: 8 }}>
                    Type: {f.finding_type} &nbsp;·&nbsp; Detected by: {f.tool} &nbsp;·&nbsp; Last confirmed: {formatDate(f.created_at)}
                  </p>
                </div>
              ))
            )}
          </section>

          <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 10, color: "#aaa", marginTop: 40, borderTop: "1px solid #eee", paddingTop: 12 }}>
            Generated by recon.ops. Automated findings require manual verification before disclosure or remediation.
          </p>
        </div>
      )}
    </ProtectedLayout>
  );
}
