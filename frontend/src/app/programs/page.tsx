"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Plus, X, Trash2 } from "lucide-react";
import { ProtectedLayout } from "@/components/protected-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import type { Program } from "@/types";

export default function ProgramsPage() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [platform, setPlatform] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function load() {
    setLoading(true);
    api
      .get<Program[]>("/api/v1/programs")
      .then(setPrograms)
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.post<Program>("/api/v1/programs", {
        name,
        platform: platform || null,
        description: description || null,
      });
      setName("");
      setPlatform("");
      setDescription("");
      setShowForm(false);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to create program.");
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteProgram(e: React.MouseEvent, id: string, name: string) {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm(`Delete "${name}"? This also deletes all its targets, scan history, and findings. This can't be undone.`)) {
      return;
    }
    setDeletingId(id);
    try {
      await api.delete(`/api/v1/programs/${id}`);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Failed to delete program.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <ProtectedLayout>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="font-mono text-xl font-semibold tracking-tight">Programs</h1>
          <p className="mt-1 text-sm text-muted-foreground">Bug bounty programs you&apos;re tracking.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? "Cancel" : "New Program"}
        </Button>
      </div>

      {showForm && (
        <Card className="mb-6">
          <CardContent className="pt-6">
            <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="name">Name</Label>
                <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Corp Bug Bounty" />
              </div>
              <div>
                <Label htmlFor="platform">Platform</Label>
                <Input id="platform" value={platform} onChange={(e) => setPlatform(e.target.value)} placeholder="HackerOne, Bugcrowd, self-hosted…" />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="description">Description</Label>
                <Input id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional notes" />
              </div>
              {error && <p className="md:col-span-2 text-sm text-critical">{error}</p>}
              <div className="md:col-span-2">
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Creating…" : "Create Program"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {error && !showForm && <p className="mb-4 text-sm text-critical">{error}</p>}

      {loading ? (
        <p className="font-mono text-sm text-muted-foreground">Loading…</p>
      ) : programs.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-sm text-muted-foreground">
              No programs yet. Create one to start adding targets and queuing scans.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {programs.map((p) => (
            <Link key={p.id} href={`/programs/${p.id}`}>
              <Card className="group relative h-full transition-colors hover:border-accent/50">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <h3 className="pr-6 font-medium">{p.name}</h3>
                    <div className="flex items-center gap-2">
                      {!p.is_active && (
                        <span className="font-mono text-[11px] uppercase text-muted-foreground">inactive</span>
                      )}
                      <button
                        onClick={(e) => deleteProgram(e, p.id, p.name)}
                        disabled={deletingId === p.id}
                        className="text-muted-foreground opacity-0 transition-opacity hover:text-critical group-hover:opacity-100"
                        title="Delete program"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {p.platform && <p className="mt-1 text-xs text-muted-foreground">{p.platform}</p>}
                  {p.description && <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{p.description}</p>}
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
