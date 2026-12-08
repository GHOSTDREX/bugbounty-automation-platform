"use client";

import { useEffect, useState } from "react";
import { Send, Plus, Trash2, Clock } from "lucide-react";
import { ProtectedLayout } from "@/components/protected-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { Program, Target, RepeaterRequestRecord } from "@/types";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

function statusColor(status: number | null): string {
  if (!status) return "text-critical";
  if (status < 300) return "text-low";
  if (status < 400) return "text-accent";
  if (status < 500) return "text-medium";
  return "text-critical";
}

export default function RepeaterPage() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [targets, setTargets] = useState<Target[]>([]);
  const [selectedProgramId, setSelectedProgramId] = useState("");
  const [selectedTargetId, setSelectedTargetId] = useState("");

  const [method, setMethod] = useState("GET");
  const [path, setPath] = useState("/");
  const [headerPairs, setHeaderPairs] = useState<[string, string][]>([["User-Agent", "recon.ops-repeater/1.0"]]);
  const [body, setBody] = useState("");

  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RepeaterRequestRecord | null>(null);
  const [history, setHistory] = useState<RepeaterRequestRecord[]>([]);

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

  function loadHistory(targetId: string) {
    api.get<RepeaterRequestRecord[]>(`/api/v1/repeater/target/${targetId}`).then(setHistory);
  }

  useEffect(() => {
    if (selectedTargetId) loadHistory(selectedTargetId);
    else setHistory([]);
  }, [selectedTargetId]);

  function addHeaderRow() {
    setHeaderPairs((p) => [...p, ["", ""]]);
  }
  function updateHeader(i: number, key: string, value: string) {
    setHeaderPairs((p) => p.map((pair, idx) => (idx === i ? [key, value] : pair)));
  }
  function removeHeader(i: number) {
    setHeaderPairs((p) => p.filter((_, idx) => idx !== i));
  }

  async function send() {
    if (!selectedTargetId) {
      setError("Pick a target first.");
      return;
    }
    setSending(true);
    setError(null);
    setResult(null);
    try {
      const headers = Object.fromEntries(headerPairs.filter(([k]) => k.trim() !== ""));
      const res = await api.post<RepeaterRequestRecord>("/api/v1/repeater/send", {
        target_id: selectedTargetId,
        method,
        path,
        headers,
        body: body || null,
      });
      setResult(res);
      loadHistory(selectedTargetId);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to send request.");
    } finally {
      setSending(false);
    }
  }

  function loadFromHistory(r: RepeaterRequestRecord) {
    setMethod(r.method);
    try {
      const u = new URL(r.url);
      setPath(u.pathname + u.search);
    } catch {
      setPath("/");
    }
    setHeaderPairs(Object.entries(r.request_headers).length ? Object.entries(r.request_headers) : [["", ""]]);
    setBody(r.request_body || "");
    setResult(r);
  }

  return (
    <ProtectedLayout>
      <div className="mb-8">
        <h1 className="font-mono text-xl font-semibold tracking-tight">Repeater</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Send a custom request against an in-scope target and inspect the raw response.
        </p>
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
        {/* Request builder */}
        <Card>
          <CardContent className="space-y-4 p-5">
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
              <Input value={path} onChange={(e) => setPath(e.target.value)} placeholder="/path?query=1" className="font-mono" />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Headers</Label>
                <Button size="sm" variant="ghost" onClick={addHeaderRow}>
                  <Plus className="h-3.5 w-3.5" /> Add
                </Button>
              </div>
              <div className="space-y-2">
                {headerPairs.map(([k, v], i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      value={k}
                      onChange={(e) => updateHeader(i, e.target.value, v)}
                      placeholder="Header-Name"
                      className="font-mono text-xs"
                    />
                    <Input
                      value={v}
                      onChange={(e) => updateHeader(i, k, e.target.value)}
                      placeholder="value"
                      className="font-mono text-xs"
                    />
                    <Button size="icon" variant="ghost" onClick={() => removeHeader(i)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <Label>Body</Label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={6}
                placeholder="Request body (for POST/PUT/PATCH)…"
                className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </div>

            {error && <p className="text-sm text-critical">{error}</p>}

            <Button onClick={send} disabled={sending || !selectedTargetId}>
              <Send className="h-3.5 w-3.5" /> {sending ? "Sending…" : "Send"}
            </Button>
          </CardContent>
        </Card>

        {/* Response viewer */}
        <Card>
          <CardContent className="p-5">
            {!result ? (
              <p className="text-sm text-muted-foreground">Send a request to see the response here.</p>
            ) : result.error_message ? (
              <div>
                <p className="mb-2 font-mono text-sm text-critical">Request failed</p>
                <p className="text-sm text-muted-foreground">{result.error_message}</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className={`font-mono text-lg font-semibold ${statusColor(result.response_status)}`}>
                    {result.response_status}
                  </span>
                  {result.response_time_ms !== null && (
                    <span className="flex items-center gap-1 font-mono text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" /> {result.response_time_ms}ms
                    </span>
                  )}
                </div>
                <div>
                  <Label>Response Headers</Label>
                  <pre className="max-h-40 overflow-auto rounded-md bg-background p-3 font-mono text-xs text-muted-foreground">
                    {Object.entries(result.response_headers).map(([k, v]) => `${k}: ${v}`).join("\n")}
                  </pre>
                </div>
                <div>
                  <Label>Response Body</Label>
                  <pre className="max-h-80 overflow-auto rounded-md bg-background p-3 font-mono text-xs text-foreground">
                    {result.response_body || "(empty)"}
                  </pre>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {history.length > 0 && (
        <Card className="mt-6">
          <CardContent className="p-5">
            <Label>History for this target</Label>
            <div className="mt-2 space-y-1">
              {history.map((r) => (
                <button
                  key={r.id}
                  onClick={() => loadFromHistory(r)}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-muted/40"
                >
                  <span className="font-mono">
                    <span className="text-accent">{r.method}</span> {r.url}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className={`font-mono text-xs ${statusColor(r.response_status)}`}>
                      {r.response_status ?? "ERR"}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">{formatDate(r.created_at)}</span>
                  </span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </ProtectedLayout>
  );
}
