"use client";

import Link from "next/link";
import {
  Radar,
  Search,
  Globe,
  Route,
  ShieldAlert,
  LayoutDashboard,
  FileText,
  Repeat,
  Crosshair,
  GitCompare,
  Plug,
  Bell,
  CheckCircle2,
  Network,
  FolderSearch,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SeverityBadge, StatusBadge } from "@/components/ui/badge";

const coreFeatures = [
  { icon: Globe, title: "Programs & Targets", desc: "Track every bug bounty program you work, with scoped, authorized targets — single-add or bulk import." },
  { icon: Search, title: "Subdomain Enum", desc: "Passive discovery via Subfinder — find what's out there before you touch anything." },
  { icon: Route, title: "HTTP Probing & Crawling", desc: "HTTPX confirms what's live; Katana maps out endpoints, including behind a login with a saved session." },
  { icon: Network, title: "Port Scanning", desc: "Naabu sweeps for open TCP ports beyond the usual web ones." },
  { icon: FolderSearch, title: "Content Discovery", desc: "ffuf brute-forces hidden paths a crawler would never find on its own." },
  { icon: ShieldAlert, title: "Vulnerability Scanning", desc: "Nuclei runs community-maintained templates, auto-updated on a schedule." },
];

const manualTools = [
  { icon: Repeat, title: "Repeater", desc: "Send a custom request against an in-scope target, edit it, resend, and inspect the raw response." },
  { icon: Crosshair, title: "Intruder", desc: "Sniper, Battering Ram, Pitchfork, or Cluster Bomb attacks with numbered payload positions — hard-capped so nothing runs away." },
  { icon: GitCompare, title: "Comparer", desc: "Diff two requests or responses side by side — the fastest way to spot an IDOR or a subtle behavioral difference." },
];

const platformFeatures = [
  { icon: LayoutDashboard, title: "Live Dashboard", desc: "Severity breakdowns and recent findings across every program, in one place." },
  { icon: CheckCircle2, title: "Finding Workflow", desc: "Track every finding through New → Triaged → Reported → Resolved, with notes attached." },
  { icon: Bell, title: "Live Notifications", desc: "Know the moment a scan turns something up — no digging through a finished report." },
  { icon: FileText, title: "Reports", desc: "Roll every finding for a program into a clean, printable report with remediation guidance." },
  { icon: Plug, title: "Integrations", desc: "Connect Bugcrowd to import program scope and track your submission statuses." },
];

const faqs = [
  {
    q: "What is this, in plain terms?",
    a: "A control panel for bug bounty work — recon scanning, manual request testing, and reporting, all in one place instead of juggling a terminal and a separate proxy tool.",
  },
  {
    q: "Do I need to know these tools already?",
    a: "No. Pick a scan type from a dropdown and the app runs the right tool with sensible defaults, showing structured results instead of raw terminal output.",
  },
  {
    q: "Is this legal to use?",
    a: "The tool itself just automates scanning and manual testing — legality depends entirely on what you point it at. Only add targets you have explicit written authorization to test, such as published scope from a platform like Bugcrowd or HackerOne.",
  },
  {
    q: "What actually runs when I click \"Run scan\"?",
    a: "Real instances of Subfinder, HTTPX, Katana, Nuclei, Naabu, or ffuf (open-source tools from ProjectDiscovery and the community), run against exactly the target you specified.",
  },
  {
    q: "What's the difference between the scanners and Repeater/Intruder?",
    a: "Scanners run automatically and report what they find. Repeater and Intruder are for manual testing — you craft the exact request yourself; Repeater sends one, Intruder sends a controlled batch with substituted payloads.",
  },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="app-background app-background-active min-h-screen bg-background">
      <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/95 px-6 py-4 backdrop-blur">
        <div className="flex items-center gap-2">
          <Radar className="h-5 w-5 text-accent drop-shadow-[0_0_6px_hsl(var(--accent)/0.6)]" />
          <span className="glow-text font-mono text-sm font-semibold tracking-tight">recon.ops</span>
        </div>
        <nav className="hidden items-center gap-6 font-mono text-xs text-muted-foreground sm:flex">
          <a href="#recon" className="hover:text-accent">Recon</a>
          <a href="#manual" className="hover:text-accent">Manual Testing</a>
          <a href="#platform" className="hover:text-accent">Platform</a>
          <a href="#faq" className="hover:text-accent">FAQ</a>
        </nav>
        <div className="flex items-center gap-3">
          {user ? (
            <Link href="/dashboard">
              <Button size="sm">Go to Dashboard</Button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button size="sm" variant="ghost">Sign in</Button>
              </Link>
              <Link href="/register">
                <Button size="sm">Get started</Button>
              </Link>
            </>
          )}
        </div>
      </header>

      <section className="mx-auto max-w-3xl px-6 py-20 text-center">
        <div className="scan-sweep mx-auto mb-8 h-px w-40" />
        <h1 className="glow-text font-mono text-3xl font-semibold tracking-tight md:text-4xl">
          Recon, exploitation, and reporting — one console.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
          Queue Subfinder / HTTPX / Katana / Nuclei / Naabu / ffuf against your authorized targets, then switch to
          Repeater, Intruder, or Comparer for manual testing — and track every finding from queue to report.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          {user ? (
            <Link href="/dashboard">
              <Button size="lg">Go to Dashboard</Button>
            </Link>
          ) : (
            <>
              <Link href="/register">
                <Button size="lg">Create free account</Button>
              </Link>
              <Link href="/login">
                <Button size="lg" variant="outline">Sign in</Button>
              </Link>
            </>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-6 pb-20">
        <p className="mb-3 text-center font-mono text-xs uppercase tracking-wider text-muted-foreground">
          What you'll actually see
        </p>
        <Card className="glow-border-hover">
          <CardContent className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Program</p>
                <p className="font-medium">Example Corp Bug Bounty</p>
              </div>
              <StatusBadge status="success" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-md bg-muted/30 px-3 py-2">
                <div>
                  <p className="text-sm">Live host: api.example.com</p>
                  <p className="font-mono text-xs text-muted-foreground">httpx</p>
                </div>
                <SeverityBadge severity="info" />
              </div>
              <div className="flex items-center justify-between rounded-md bg-muted/30 px-3 py-2">
                <div>
                  <p className="text-sm">Exposed debug endpoint</p>
                  <p className="font-mono text-xs text-muted-foreground">nuclei</p>
                </div>
                <SeverityBadge severity="high" />
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <section id="recon" className="mx-auto max-w-5xl px-6 pb-20">
        <p className="mb-6 text-center font-mono text-xs uppercase tracking-wider text-muted-foreground">
          Recon &amp; Scanning
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {coreFeatures.map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="glow-border-hover">
              <CardContent className="p-5">
                <Icon className="mb-3 h-5 w-5 text-accent" />
                <h3 className="mb-1 text-sm font-medium">{title}</h3>
                <p className="text-sm text-muted-foreground">{desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section id="manual" className="mx-auto max-w-5xl px-6 pb-20">
        <p className="mb-6 text-center font-mono text-xs uppercase tracking-wider text-muted-foreground">
          Manual Testing
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          {manualTools.map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="glow-border-hover">
              <CardContent className="p-5">
                <Icon className="mb-3 h-5 w-5 text-accent" />
                <h3 className="mb-1 text-sm font-medium">{title}</h3>
                <p className="text-sm text-muted-foreground">{desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section id="platform" className="mx-auto max-w-5xl px-6 pb-24">
        <p className="mb-6 text-center font-mono text-xs uppercase tracking-wider text-muted-foreground">
          Platform
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {platformFeatures.map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="glow-border-hover">
              <CardContent className="p-5">
                <Icon className="mb-3 h-5 w-5 text-accent" />
                <h3 className="mb-1 text-sm font-medium">{title}</h3>
                <p className="text-sm text-muted-foreground">{desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-t border-border px-6 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-6 text-center font-mono text-sm uppercase tracking-wider text-muted-foreground">
            How it works
          </h2>
          <ol className="space-y-4">
            {[
              "Create a program and add your authorized, in-scope targets.",
              "Queue a scan — or run a full assessment across every target with one click.",
              "Switch to Repeater, Intruder, or Comparer for hands-on testing when a finding needs a closer look.",
              "Triage each finding, then roll it all into a report from the History tab.",
            ].map((step, i) => (
              <li key={i} className="flex gap-4">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-accent/40 font-mono text-xs text-accent">
                  {i + 1}
                </span>
                <span className="text-sm text-muted-foreground">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="faq" className="border-t border-border px-6 py-16">
        <div className="mx-auto max-w-2xl">
          <h2 className="mb-6 text-center font-mono text-sm uppercase tracking-wider text-muted-foreground">
            FAQ
          </h2>
          <div className="space-y-6">
            {faqs.map(({ q, a }) => (
              <div key={q}>
                <p className="mb-1 text-sm font-medium">{q}</p>
                <p className="text-sm text-muted-foreground">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-border px-6 py-8 text-center text-xs text-muted-foreground">
        Only scan targets you are explicitly authorized to test.
      </footer>
    </div>
  );
}
