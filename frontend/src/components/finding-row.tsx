"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, StickyNote } from "lucide-react";
import { SeverityBadge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import type { Finding, FindingStatus } from "@/types";

const STATUS_OPTIONS: { value: FindingStatus; label: string; color: string }[] = [
  { value: "new", label: "New", color: "text-info" },
  { value: "triaged", label: "Triaged", color: "text-accent" },
  { value: "reported", label: "Reported", color: "text-medium" },
  { value: "resolved", label: "Resolved", color: "text-low" },
  { value: "false_positive", label: "False Positive", color: "text-muted-foreground" },
];

export function FindingRow({ finding, onUpdated }: { finding: Finding; onUpdated?: (f: Finding) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState<FindingStatus>(finding.status);
  const [notes, setNotes] = useState(finding.notes || "");
  const [saving, setSaving] = useState(false);
  const [savedRecently, setSavedRecently] = useState(false);

  async function updateStatus(newStatus: FindingStatus) {
    setStatus(newStatus);
    setSaving(true);
    try {
      const updated = await api.patch<Finding>(`/api/v1/findings/${finding.id}`, { status: newStatus });
      onUpdated?.(updated);
      flashSaved();
    } finally {
      setSaving(false);
    }
  }

  async function saveNotes() {
    setSaving(true);
    try {
      const updated = await api.patch<Finding>(`/api/v1/findings/${finding.id}`, { notes });
      onUpdated?.(updated);
      flashSaved();
    } finally {
      setSaving(false);
    }
  }

  function flashSaved() {
    setSavedRecently(true);
    setTimeout(() => setSavedRecently(false), 1500);
  }

  const statusMeta = STATUS_OPTIONS.find((s) => s.value === status)!;

  return (
    <div className="border-b border-border last:border-0">
      <div className="flex items-start justify-between gap-4 px-3 py-2.5">
        <button onClick={() => setExpanded((v) => !v)} className="flex min-w-0 flex-1 items-start gap-2 text-left">
          {expanded ? (
            <ChevronUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          )}
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm">
              {finding.title}
              {finding.is_new && (
                <span className="rounded-sm bg-accent px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-accent-foreground">
                  new
                </span>
              )}
              {finding.notes && <StickyNote className="h-3 w-3 shrink-0 text-muted-foreground" />}
            </p>
            <p className="truncate font-mono text-xs text-muted-foreground">{finding.matched_at}</p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-3">
          <SeverityBadge severity={finding.severity} />
          <select
            value={status}
            onChange={(e) => updateStatus(e.target.value as FindingStatus)}
            disabled={saving}
            className={cn(
              "h-7 rounded-md border border-border bg-background px-2 font-mono text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              statusMeta.color
            )}
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value} className="text-foreground">
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {expanded && (
        <div className="space-y-2 border-t border-border bg-muted/20 px-3 py-3">
          {finding.description && <p className="text-sm text-muted-foreground">{finding.description}</p>}
          <p className="font-mono text-[11px] text-muted-foreground">
            {finding.finding_type} · {finding.tool}
          </p>
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={saveNotes}
              rows={2}
              placeholder="Add a note — why you triaged this, report link, etc."
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
            {savedRecently && <p className="mt-1 font-mono text-[10px] text-low">Saved</p>}
          </div>
        </div>
      )}
    </div>
  );
}
