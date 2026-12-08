"use client";

import { useState } from "react";
import { Binary, Link2, KeyRound, Hash } from "lucide-react";
import { ProtectedLayout } from "@/components/protected-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Tab = "base64" | "url" | "jwt" | "hex";

const TABS: { id: Tab; label: string; icon: typeof Binary }[] = [
  { id: "base64", label: "Base64", icon: Binary },
  { id: "url", label: "URL", icon: Link2 },
  { id: "jwt", label: "JWT", icon: KeyRound },
  { id: "hex", label: "Hex", icon: Hash },
];

function TextArea({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={6}
      className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    />
  );
}

function Base64Tool() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [err, setErr] = useState<string | null>(null);

  function encode() {
    setErr(null);
    try {
      setOutput(btoa(unescape(encodeURIComponent(input))));
    } catch {
      setErr("Couldn't encode this input.");
    }
  }
  function decode() {
    setErr(null);
    try {
      setOutput(decodeURIComponent(escape(atob(input.trim()))));
    } catch {
      setErr("Not valid Base64.");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <Label>Input</Label>
        <TextArea value={input} onChange={setInput} placeholder="Text or Base64 string…" />
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={encode}>Encode →</Button>
        <Button size="sm" variant="outline" onClick={decode}>Decode →</Button>
      </div>
      {err && <p className="text-sm text-critical">{err}</p>}
      <div>
        <Label>Output</Label>
        <TextArea value={output} onChange={setOutput} />
      </div>
    </div>
  );
}

function UrlTool() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  return (
    <div className="space-y-4">
      <div>
        <Label>Input</Label>
        <TextArea value={input} onChange={setInput} placeholder="Text or URL-encoded string…" />
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => setOutput(encodeURIComponent(input))}>Encode →</Button>
        <Button size="sm" variant="outline" onClick={() => setOutput(decodeURIComponent(input))}>Decode →</Button>
      </div>
      <div>
        <Label>Output</Label>
        <TextArea value={output} onChange={setOutput} />
      </div>
    </div>
  );
}

function JwtTool() {
  const [input, setInput] = useState("");
  const [header, setHeader] = useState("");
  const [payload, setPayload] = useState("");
  const [err, setErr] = useState<string | null>(null);

  function base64UrlDecode(str: string): string {
    const padded = str.replace(/-/g, "+").replace(/_/g, "/").padEnd(str.length + ((4 - (str.length % 4)) % 4), "=");
    return decodeURIComponent(escape(atob(padded)));
  }

  function decode() {
    setErr(null);
    setHeader("");
    setPayload("");
    const parts = input.trim().split(".");
    if (parts.length < 2) {
      setErr("Doesn't look like a JWT (expected header.payload.signature).");
      return;
    }
    try {
      setHeader(JSON.stringify(JSON.parse(base64UrlDecode(parts[0])), null, 2));
      setPayload(JSON.stringify(JSON.parse(base64UrlDecode(parts[1])), null, 2));
    } catch {
      setErr("Couldn't decode — malformed JWT segments.");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <Label>JWT</Label>
        <TextArea value={input} onChange={setInput} placeholder="eyJhbGciOi..." />
      </div>
      <Button size="sm" onClick={decode}>Decode</Button>
      {err && <p className="text-sm text-critical">{err}</p>}
      <p className="text-xs text-muted-foreground">
        This decodes the header/payload only — it does not verify the signature.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Header</Label>
          <TextArea value={header} onChange={setHeader} />
        </div>
        <div>
          <Label>Payload</Label>
          <TextArea value={payload} onChange={setPayload} />
        </div>
      </div>
    </div>
  );
}

function HexTool() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [err, setErr] = useState<string | null>(null);

  function encode() {
    setErr(null);
    const bytes = new TextEncoder().encode(input);
    setOutput(Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join(" "));
  }
  function decode() {
    setErr(null);
    try {
      const clean = input.replace(/\s+/g, "");
      if (clean.length % 2 !== 0) throw new Error();
      const bytes = new Uint8Array(clean.match(/.{2}/g)!.map((b) => parseInt(b, 16)));
      setOutput(new TextDecoder().decode(bytes));
    } catch {
      setErr("Not valid hex.");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <Label>Input</Label>
        <TextArea value={input} onChange={setInput} placeholder="Text or hex bytes…" />
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={encode}>Encode →</Button>
        <Button size="sm" variant="outline" onClick={decode}>Decode →</Button>
      </div>
      {err && <p className="text-sm text-critical">{err}</p>}
      <div>
        <Label>Output</Label>
        <TextArea value={output} onChange={setOutput} />
      </div>
    </div>
  );
}

export default function ToolsPage() {
  const [tab, setTab] = useState<Tab>("base64");

  return (
    <ProtectedLayout>
      <div className="mb-8">
        <h1 className="font-mono text-xl font-semibold tracking-tight">Tools</h1>
        <p className="mt-1 text-sm text-muted-foreground">Encoding/decoding utilities for manual testing.</p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              tab === id ? "bg-accent/15 text-accent" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="p-5">
          {tab === "base64" && <Base64Tool />}
          {tab === "url" && <UrlTool />}
          {tab === "jwt" && <JwtTool />}
          {tab === "hex" && <HexTool />}
        </CardContent>
      </Card>
    </ProtectedLayout>
  );
}
