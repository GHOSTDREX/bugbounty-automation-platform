"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Settings, LogOut, ChevronUp, User as UserIcon } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export function SidebarAccountMenu({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const initial = (user?.full_name || user?.email || "?").charAt(0).toUpperCase();

  return (
    <div ref={ref} className="relative shrink-0 border-t border-border p-3">
      {open && (
        <div className="absolute bottom-full left-3 right-3 mb-2 overflow-hidden rounded-md border border-border bg-surface shadow-lg">
          <Link
            href="/settings"
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
            className="flex items-center gap-2.5 px-3 py-2.5 font-mono text-sm text-foreground transition-colors hover:bg-muted/50"
          >
            <Settings className="h-4 w-4" />
            Settings
          </Link>
          <button
            onClick={logout}
            className="flex w-full items-center gap-2.5 px-3 py-2.5 font-mono text-sm text-muted-foreground transition-colors hover:bg-critical/10 hover:text-critical"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left transition-colors hover:bg-muted/50"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/15 font-mono text-xs font-semibold text-accent">
          {initial}
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-sm text-foreground">
          {user?.full_name || "Account"}
        </span>
        <ChevronUp className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${open ? "" : "rotate-180"}`} />
      </button>
    </div>
  );
}
