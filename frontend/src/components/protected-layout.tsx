"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Menu } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Sidebar } from "@/components/sidebar";

/** Wraps any page that requires an authenticated user; redirects to /login otherwise. */
export function ProtectedLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <p className="font-mono text-sm text-muted-foreground">Loading…</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background print:h-auto print:overflow-visible">
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setMobileOpen(false)} />
      )}
      <div
        className={`no-print fixed inset-y-0 left-0 z-50 h-screen shrink-0 transform transition-transform duration-200 md:static md:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <Sidebar onNavigate={() => setMobileOpen(false)} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden print:overflow-visible">
        <div className="no-print flex shrink-0 items-center gap-3 border-b border-border p-4 md:hidden">
          <button onClick={() => setMobileOpen(true)} className="text-muted-foreground">
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-mono text-sm font-semibold">recon.ops</span>
        </div>
        <main className="app-background flex-1 overflow-y-auto p-4 md:p-8 print:h-auto print:overflow-visible print:p-0 print:before:hidden print:after:hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
