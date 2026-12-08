"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { History as HistoryIcon } from "lucide-react";
import { ProtectedLayout } from "@/components/protected-layout";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { Program } from "@/types";

export default function HistoryPage() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<Program[]>("/api/v1/programs").then(setPrograms).finally(() => setLoading(false));
  }, []);

  return (
    <ProtectedLayout>
      <div className="mb-8">
        <h1 className="font-mono text-xl font-semibold tracking-tight">History</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pick a program to see every finding across all its targets, and generate a report.
        </p>
      </div>

      {loading ? (
        <p className="font-mono text-sm text-muted-foreground">Loading…</p>
      ) : programs.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No programs yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {programs.map((p) => (
            <Link key={p.id} href={`/history/${p.id}`}>
              <Card className="h-full transition-colors hover:border-accent/50">
                <CardContent className="p-5">
                  <div className="mb-2 flex items-center gap-2 text-muted-foreground">
                    <HistoryIcon className="h-4 w-4" />
                    <span className="font-mono text-[11px] uppercase tracking-wider">View history</span>
                  </div>
                  <h3 className="font-medium">{p.name}</h3>
                  {p.platform && <p className="mt-1 text-xs text-muted-foreground">{p.platform}</p>}
                  <p className="mt-4 font-mono text-xs text-muted-foreground">{p.target_count} target(s)</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </ProtectedLayout>
  );
}
