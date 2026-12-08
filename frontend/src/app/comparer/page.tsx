"use client";

import { useMemo, useState } from "react";
import { diffLines, diffWords, type Change } from "diff";
import { GitCompare, ArrowLeftRight } from "lucide-react";
import { ProtectedLayout } from "@/components/protected-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type DiffMode = "lines" | "words";

function DiffView({ changes }: { changes: Change[] }) {
  return (
    <pre className="max-h-[600px] overflow-auto whitespace-pre-wrap break-all rounded-md bg-background p-3 font-mono text-xs leading-relaxed">
      {changes.map((part, i) => (
        <span
          key={i}
          className={cn(
            part.added && "bg-low/20 text-low",
            part.removed && "bg-critical/20 text-critical line-through decoration-critical/60",
            !part.added && !part.removed && "text-foreground"
          )}
        >
          {part.value}
        </span>
      ))}
    </pre>
  );
}

export default function ComparerPage() {
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const [mode, setMode] = useState<DiffMode>("lines");

  const changes = useMemo(() => {
    if (!left && !right) return [];
    return mode === "lines" ? diffLines(left, right) : diffWords(left, right);
  }, [left, right, mode]);

  const addedCount = changes.filter((c) => c.added).length;
  const removedCount = changes.filter((c) => c.removed).length;

  function swap() {
    setLeft(right);
    setRight(left);
  }

  return (
    <ProtectedLayout>
      <div className="mb-8">
        <h1 className="font-mono text-xl font-semibold tracking-tight">Comparer</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste two requests, responses, or any text to diff them side by side — useful for spotting subtle
          differences between two users' access (IDOR), two payload responses, or before/after a fix.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground">Diff by:</span>
          {(["lines", "words"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                "rounded-md px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors",
                mode === m ? "bg-accent/15 text-accent" : "text-muted-foreground hover:bg-muted/40"
              )}
            >
              {m}
            </button>
          ))}
        </div>
        <Button size="sm" variant="outline" onClick={swap}>
          <ArrowLeftRight className="h-3.5 w-3.5" /> Swap
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="p-4">
            <Label>Left (original)</Label>
            <textarea
              value={left}
              onChange={(e) => setLeft(e.target.value)}
              rows={12}
              placeholder="Paste the first response/request here…"
              className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <Label>Right (comparison)</Label>
            <textarea
              value={right}
              onChange={(e) => setRight(e.target.value)}
              rows={12}
              placeholder="Paste the second response/request here…"
              className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </CardContent>
        </Card>
      </div>

      {(left || right) && (
        <Card className="mt-4">
          <CardContent className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-xs">
                <GitCompare className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-low">+{addedCount} added</span>
                <span className="text-muted-foreground">/</span>
                <span className="text-critical">-{removedCount} removed</span>
              </div>
            </div>
            <DiffView changes={changes} />
          </CardContent>
        </Card>
      )}
    </ProtectedLayout>
  );
}
