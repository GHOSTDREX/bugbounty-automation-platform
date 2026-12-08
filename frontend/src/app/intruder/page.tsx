"use client";

import { useEffect, useState } from "react";
import { Play, AlertTriangle, Plus, Trash2, Target as TargetIcon } from "lucide-react";
import { ProtectedLayout } from "@/components/protected-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { api, ApiError } from "@/lib/api";
import type { Program, Target, IntruderResult, AttackType, IntruderPosition } from "@/types";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];
const MAX_TOTAL_REQUESTS = 50;

const ATTACK_TYPES: { value: AttackType; label: string; desc: string }[] = [
  { value: "sniper", label: "Sniper", desc: "One position fuzzed at a time; others stay at base value." },
  { value: "battering_ram", label: "Battering ram", desc: "Same payload inserted into every position at once." },
  { value: "pitchfork", label: "Pitchfork", desc: "Lists run in lockstep — position N's item N with position M's item N." },
  { value: "cluster_bomb", label: "Cluster bomb", desc: "Every combination of every position's payloads." },
];

function statusColor(status: number | null): string {
  if (!status) return "text-critical";
  if (status < 300) return "text-low";
  if (status < 400) return "text-accent";
  if (status < 500) return "text-medium";
  return "text-critical";
}

function emptyPosition(n: number): IntruderPosition {
  return { position: n, base_value: "", payloads: [] };
}

export default function IntruderPage() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [targets, setTargets] = useState<Target[]>([]);
  const [selectedProgramId, setSelectedProgramId] = useState("");
  const [selectedTargetId, setSelectedTargetId] = useState("");

  const [method, setMethod] = useState("GET");
  const [pathTemplate, setPathTemplate] = useState("/{{1}}");
  const [bodyTemplate, setBodyTemplate] = useState("");
  const [attackType, setAttackType] = useState<AttackType>("sniper");
  const [positions, setPositions] = useState<IntruderPosition[]>([emptyPosition(1)]);
  const [payloadDrafts, setPayloadDrafts] = useState<Record<number, string>>({ 1: "" });
  const [delayMs, setDelayMs] = useState(300);

  const [estimate, setEstimate] = useState<number | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<IntruderResult[]>([]);
  const [selectedResult, setSelectedResult] = useState<IntruderResult | null>(null);

  useEffect(() => {
    api.get<Program[]>("/api/v1/programs").then(setPrograms);
  }, []);

  useEffect(() => {
    if (!selectedProgramId) {
      setTargets([]);
      return;
    }
    api.get<Target[]>(`/api/v1/programs/${selectedProgramId}/targets`).then(setTargets);
    setSelectedTargetId("");
  }, [selectedProgramId]);

  function buildPayload(id: string) {
    const positionsWithPayloads = positions.map((p) => ({
      ...p,
      payloads: (payloadDrafts[p.position] || "").split("\n").map((x) => x.trim()).filter(Boolean),
    }));
    return {
      target_id: id,
      method,
      path_template: pathTemplate,
      headers: {},
      body_template: bodyTemplate || null,
      attack_type: attackType,
      positions: positionsWithPayloads,
      delay_ms: delayMs,
    };
  }

  // Live estimate — recompute whenever the shape of the attack changes.
  useEffect(() => {
    if (!selectedTargetId || positions.some((p) => !(payloadDrafts[p.position] || "").trim())) {
      setEstimate(null);
      return;
    }
    setEstimating(true);
    const handle = setTimeout(() => {
      api
        .post<number>("/api/v1/intruder/estimate", buildPayload(selectedTargetId))
        .then(setEstimate)
        .catch(() => setEstimate(null))
        .finally(() => setEstimating(false));
    }, 400);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTargetId, method, pathTemplate, bodyTemplate, attackType, positions, payloadDrafts, delayMs]);

  function addPosition() {
    if (positions.length >= 8) return;
    const nextNum = Math.max(...positions.map((p) => p.position)) + 1;
    setPositions((p) => [...p, emptyPosition(nextNum)]);
    setPayloadDrafts((d) => ({ ...d, [nextNum]: "" }));
  }
  function removePosition(pos: number) {
    setPositions((p) => p.filter((x) => x.position !== pos));
    setPayloadDrafts((d) => {
      const copy = { ...d };
      delete copy[pos];
      return copy;
    });
  }
  function insertMarker(pos: number) {
    setPathTemplate((t) => t + `{{${pos}}}`);
  }

  async function run() {
    if (!selectedTargetId) {
      setError("Pick a target first.");
      return;
    }
    setRunning(true);
    setError(null);
    setResults([]);
    setSelectedResult(null);
    try {
      const res = await api.post<IntruderResult[]>("/api/v1/intruder/run", buildPayload(selectedTargetId));
      setResults(res);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Intruder run failed.");
    } finally {
      setRunning(false);
    }
  }

  const overCap = estimate !== null && estimate > MAX_TOTAL_REQUESTS;

  return (
    <ProtectedLayout>
      <div className="mb-8">
        <h1 className="font-mono text-xl font-semibold tracking-tight">Intruder</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Burp-style automated attacks against numbered positions in a request template.
        </p>
      </div>

      <div className="mb-4 flex items-start gap-2 rounded-md border border-medium/30 bg-medium/10 px-3 py-2 text-sm text-medium">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Hard-capped at {MAX_TOTAL_REQUESTS} requests per run with a minimum {300}ms delay, enforced server-side —
          Cluster Bomb especially can multiply fast. Only use this against targets you're explicitly authorized to test.
        </span>
      </div>

      <Card className="mb-6">
        <CardContent className="grid gap-4 p-5 sm:grid-cols-2">
          <div>
            <Label>Program</Label>
            <select
              value={selectedProgramId}
              onChange={(e) => setSelectedProgramId(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm font-mono text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <option value="">Select a program…</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <Label>Target</Label>
            <select
              value={selectedTargetId}
              onChange={(e) => setSelectedTargetId(e.target.value)}
              disabled={!selectedProgramId}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm font-mono text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
            >
              <option value="">Select a target…</option>
              {targets.map((t) => (
                <option key={t.id} value={t.id}>{t.value}{!t.in_scope ? " (out of scope)" : ""}</option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4 p-5">
            <div>
              <Label>Attack type</Label>
              <select
                value={attackType}
                onChange={(e) => setAttackType(e.target.value as AttackType)}
                className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm font-mono text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {ATTACK_TYPES.map((a) => (
                  <option key={a.value} value={a.value}>{a.label}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-muted-foreground">
                {ATTACK_TYPES.find((a) => a.value === attackType)?.desc}
              </p>
            </div>

            <div className="flex gap-2">
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="h-9 w-28 rounded-md border border-border bg-background px-2 text-sm font-mono text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <Input value={pathTemplate} onChange={(e) => setPathTemplate(e.target.value)} placeholder="/user/{{1}}" className="font-mono" />
            </div>

            <div>
              <Label>Body template (optional)</Label>
              <textarea
                value={bodyTemplate}
                onChange={(e) => setBodyTemplate(e.target.value)}
                rows={3}
                placeholder='{"id": "{{1}}", "role": "{{2}}"}'
                className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Positions</Label>
                <Button size="sm" variant="ghost" onClick={addPosition} disabled={positions.length >= 8}>
                  <Plus className="h-3.5 w-3.5" /> Add position
                </Button>
              </div>
              <div className="space-y-3">
                {positions.map((p) => (
                  <div key={p.position} className="rounded-md border border-border p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <button
                        onClick={() => insertMarker(p.position)}
                        className="flex items-center gap-1 font-mono text-xs text-accent hover:underline"
                        title="Insert this marker into the path"
                      >
                        <TargetIcon className="h-3 w-3" /> {`{{${p.position}}}`}
                      </button>
                      {positions.length > 1 && (
                        <Button size="icon" variant="ghost" onClick={() => removePosition(p.position)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                    <Input
                      value={p.base_value}
                      onChange={(e) =>
                        setPositions((ps) => ps.map((x) => (x.position === p.position ? { ...x, base_value: e.target.value } : x)))
                      }
                      placeholder="Base value (used when not being fuzzed, e.g. Sniper)"
                      className="mb-2 font-mono text-xs"
                    />
                    <textarea
                      value={payloadDrafts[p.position] || ""}
                      onChange={(e) => setPayloadDrafts((d) => ({ ...d, [p.position]: e.target.value }))}
                      rows={4}
                      placeholder={"Payloads, one per line\n1\n2\nadmin"}
                      className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <Label>Delay between requests (ms)</Label>
              <Input
                type="number"
                min={200}
                max={10000}
                value={delayMs}
                onChange={(e) => setDelayMs(Number(e.target.value))}
                className="w-32 font-mono"
              />
            </div>

            <div className={`rounded-md border px-3 py-2 text-sm ${overCap ? "border-critical/40 bg-critical/10 text-critical" : "border-border bg-muted/30 text-muted-foreground"}`}>
              {estimating ? "Calculating…" : estimate === null ? "Fill in all payload lists to see the request count." : (
                <>This run will send <strong>{estimate}</strong> request{estimate === 1 ? "" : "s"}{overCap ? ` — exceeds the ${MAX_TOTAL_REQUESTS} cap` : ""}.</>
              )}
            </div>

            {error && <p className="text-sm text-critical">{error}</p>}

            <Button onClick={run} disabled={running || !selectedTargetId || overCap || estimate === null}>
              <Play className="h-3.5 w-3.5" /> {running ? "Running…" : "Run"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            {!selectedResult ? (
              <p className="text-sm text-muted-foreground">
                {results.length > 0 ? "Click a row in the results table to inspect its response." : "Run an attack to see responses here."}
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted-foreground">{selectedResult.payload_value}</span>
                  <span className={`font-mono text-lg font-semibold ${statusColor(selectedResult.response_status)}`}>
                    {selectedResult.response_status ?? "ERR"}
                  </span>
                </div>
                {selectedResult.error_message ? (
                  <p className="text-sm text-critical">{selectedResult.error_message}</p>
                ) : (
                  <pre className="max-h-80 overflow-auto rounded-md bg-background p-3 font-mono text-xs text-foreground">
                    {selectedResult.response_body || "(empty)"}
                  </pre>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {results.length > 0 && (
        <Card className="mt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Positions</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Length</TableHead>
                <TableHead>Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.map((r) => (
                <TableRow
                  key={r.id}
                  className={`cursor-pointer ${selectedResult?.id === r.id ? "bg-muted/40" : ""}`}
                  onClick={() => setSelectedResult(r)}
                >
                  <TableCell className="font-mono text-xs">{r.payload_value}</TableCell>
                  <TableCell className={`font-mono text-xs ${statusColor(r.response_status)}`}>
                    {r.response_status ?? "ERR"}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {r.response_body?.length ?? "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {r.response_time_ms !== null ? `${r.response_time_ms}ms` : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </ProtectedLayout>
  );
}
