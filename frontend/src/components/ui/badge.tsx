import { type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import type { Severity, JobStatus } from "@/types";

const severityClasses: Record<Severity, string> = {
  critical: "bg-critical/15 text-critical border-critical/40 shadow-[0_0_8px_hsl(var(--critical)/0.25)]",
  high: "bg-high/15 text-high border-high/40 shadow-[0_0_8px_hsl(var(--high)/0.25)]",
  medium: "bg-medium/15 text-medium border-medium/40",
  low: "bg-low/15 text-low border-low/40",
  info: "bg-info/15 text-info border-info/40",
};

const statusClasses: Record<JobStatus, string> = {
  queued: "bg-info/15 text-info border-info/40",
  running: "bg-accent/15 text-accent border-accent/40 shadow-[0_0_8px_hsl(var(--accent)/0.3)]",
  success: "bg-low/15 text-low border-low/40",
  failed: "bg-critical/15 text-critical border-critical/40",
  cancelled: "bg-muted-foreground/15 text-muted-foreground border-muted-foreground/40",
};

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-mono uppercase tracking-wider",
        className
      )}
      {...props}
    />
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <Badge className={severityClasses[severity]}>{severity}</Badge>;
}

export function StatusBadge({ status }: { status: JobStatus }) {
  return <Badge className={statusClasses[status]}>{status}</Badge>;
}
