"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FolderKanban, History, Wrench, Repeat, Crosshair, GitCompare, Plug, Radar } from "lucide-react";
import { cn } from "@/lib/utils";
import { SidebarAccountMenu } from "@/components/sidebar-account-menu";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/programs", label: "Programs", icon: FolderKanban },
  { href: "/history", label: "History", icon: History },
  { href: "/repeater", label: "Repeater", icon: Repeat },
  { href: "/intruder", label: "Intruder", icon: Crosshair },
  { href: "/comparer", label: "Comparer", icon: GitCompare },
  { href: "/tools", label: "Tools", icon: Wrench },
  { href: "/integrations", label: "Integrations", icon: Plug },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-60 flex-col overflow-y-auto border-r border-border bg-surface">
      <Link href="/" className="flex shrink-0 items-center gap-2 border-b border-border px-5 py-5">
        <Radar className="h-5 w-5 text-accent drop-shadow-[0_0_6px_hsl(var(--accent)/0.6)]" />
        <span className="glow-text font-mono text-sm font-semibold tracking-tight">recon.ops</span>
      </Link>

      <nav className="flex-1 space-y-1 p-3">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={cn(
                "group flex items-center gap-2.5 rounded-md border border-transparent px-3 py-2 font-mono text-sm font-medium transition-all",
                active
                  ? "border-accent/30 bg-accent/10 text-accent shadow-[0_0_12px_hsl(var(--accent)/0.15)]"
                  : "text-muted-foreground hover:border-border hover:bg-muted/50 hover:text-foreground"
              )}
            >
              <Icon className={cn("h-4 w-4 transition-colors", active && "drop-shadow-[0_0_5px_hsl(var(--accent)/0.7)]")} />
              <span className="flex items-center gap-1">
                <span className={cn("text-accent/60 opacity-0 transition-opacity", active && "opacity-100")}>{">"}</span>
                {label}
              </span>
            </Link>
          );
        })}
      </nav>

      <SidebarAccountMenu onNavigate={onNavigate} />
    </aside>
  );
}
