"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft, ChevronRight, ClipboardCheck, Download, FileText, LayoutDashboard, Menu, RefreshCw, Settings, Shield, Users, X,
} from "lucide-react";
import { Brand } from "@/components/Brand";
import { HoneycombBand } from "@/components/HoneycombField";
import { UserMenu } from "@/components/UserMenu";
import { useApi } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/lib/shared/types";

const GROUPS = [
  {
    title: "Main",
    items: [
      { href: "/admin", label: "Overview", Icon: LayoutDashboard },
      { href: "/admin/queue", label: "Review Queue", Icon: ClipboardCheck },
      { href: "/admin/students", label: "Students", Icon: Users },
    ],
  },
  { title: "Operations", items: [{ href: "/admin/reports", label: "CSV Reports", Icon: Download }] },
  { title: "System", items: [{ href: "/admin/settings", label: "Settings", Icon: Settings }] },
];

function isActive(path: string, href: string) {
  if (href === "/admin") return path === "/admin";
  if (href === "/admin/queue") return path.startsWith("/admin/queue") || path.startsWith("/admin/resumes");
  return path.startsWith(href);
}

function NavItems({ path, collapsed, onNavigate }: { path: string; collapsed?: boolean; onNavigate?: () => void }) {
  return (
    <>
      {GROUPS.map((group) => (
        <div key={group.title}>
          {!collapsed && <p className="section-label px-3 mb-2">{group.title}</p>}
          <div className="space-y-0.5">
            {group.items.map(({ href, label, Icon }) => {
              const active = isActive(path, href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onNavigate}
                  title={collapsed ? label : undefined}
                  className={cn(
                    "w-full flex items-center gap-3 rounded-md border",
                    collapsed ? "px-2.5 py-2.5 justify-center" : "px-3 py-2.5",
                    active ? "bg-primary/10 text-primary border-primary/15" : "text-muted-foreground hover:text-foreground hover:bg-accent/50 border-transparent",
                  )}
                >
                  <Icon size={16} strokeWidth={1.5} className="shrink-0" />
                  {!collapsed && <span className="text-[13px] font-medium truncate">{label}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}

/**
 * Admin shell, laid out like MyCodeBud's admin dashboard: fixed collapsible
 * sidebar (logo, grouped nav, collapse toggle, profile), sticky blurred top
 * bar with counters, content area over an L1 honeycomb band.
 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const counts = useApi<{ user: SessionUser; pending: number; total: number }>("/api/admin/counts");

  useEffect(() => {
    setCollapsed(localStorage.getItem("cbr_sidebar") === "1");
  }, []);
  useEffect(() => {
    // Counters follow the reviewer around: refresh on every page change.
    void counts.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  const toggle = () => {
    localStorage.setItem("cbr_sidebar", collapsed ? "0" : "1");
    setCollapsed(!collapsed);
  };
  const user = counts.data?.user;

  return (
    <div className="min-h-screen flex">
      <aside className={cn("hidden lg:flex flex-col fixed left-0 top-0 h-screen bg-sidebar border-r border-sidebar-border z-40 transition-shape duration-300", collapsed ? "w-[68px]" : "w-[240px]")}>
        <div className="h-16 flex items-center px-4 border-b border-sidebar-border shrink-0">
          <Brand href="/admin" size="sm" tag={!collapsed} className={collapsed ? "[&>span]:hidden" : ""} />
        </div>
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-6 mh-scroll">
          <NavItems path={path} collapsed={collapsed} />
        </div>
        <button onClick={toggle} className="h-12 flex items-center justify-center border-t border-sidebar-border text-muted-foreground/70 hover:text-muted-foreground" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {collapsed ? <ChevronRight size={16} strokeWidth={1.5} /> : <ChevronLeft size={16} strokeWidth={1.5} />}
        </button>
        <div className="border-t border-sidebar-border p-3">
          {user && <UserMenu name={user.name} email={user.email} settingsHref="/admin/settings" collapsed={collapsed} side="top" />}
        </div>
      </aside>

      {mobileOpen && (
        <>
          <div onClick={() => setMobileOpen(false)} className="fixed inset-0 bg-black/60 z-40 lg:hidden" />
          <aside className="fixed left-0 top-0 h-screen w-[280px] bg-sidebar border-r border-sidebar-border z-50 lg:hidden flex flex-col">
            <div className="h-16 flex items-center justify-between px-4 border-b border-sidebar-border">
              <Brand href="/admin" size="sm" />
              <button onClick={() => setMobileOpen(false)} className="p-2 rounded-md hover:bg-accent/50 text-muted-foreground" aria-label="Close navigation">
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>
            <div className="flex-1 py-4 px-3 space-y-6 overflow-y-auto">
              <NavItems path={path} onNavigate={() => setMobileOpen(false)} />
            </div>
            <div className="border-t border-sidebar-border p-3">
              {user && <UserMenu name={user.name} email={user.email} settingsHref="/admin/settings" side="top" />}
            </div>
          </aside>
        </>
      )}

      <div className={cn("flex-1 min-w-0 transition-shape duration-300", collapsed ? "lg:ml-[68px]" : "lg:ml-[240px]")}>
        <header className="bg-background/80 backdrop-blur-xl border-b border-border sticky top-0 z-30">
          <div className="h-16 flex items-center justify-between px-4 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-md hover:bg-accent/50 text-muted-foreground" aria-label="Open navigation">
                <Menu size={20} strokeWidth={1.5} />
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <Shield size={16} strokeWidth={1.5} className="text-muted-foreground shrink-0" />
                <h1 className="text-sm font-bold text-foreground truncate">Resume Review</h1>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/admin/queue?status=pending" className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/20 hover:border-primary/40">
                <ClipboardCheck size={12} strokeWidth={1.5} className="text-primary" />
                <span className="numeric text-xs font-semibold text-primary">{counts.data?.pending ?? "–"}</span>
                <span className="text-[10px] text-primary/70">awaiting review</span>
              </Link>
              <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted border border-border">
                <FileText size={12} strokeWidth={1.5} className="text-muted-foreground" />
                <span className="numeric text-xs font-semibold text-foreground">{counts.data?.total ?? "–"}</span>
                <span className="text-[10px] text-muted-foreground/70">resumes</span>
              </div>
              <button onClick={() => void counts.reload()} className="p-2 rounded-md hover:bg-accent/50 text-muted-foreground hover:text-foreground" title="Refresh counts">
                <RefreshCw size={14} strokeWidth={1.5} className={counts.loading ? "animate-spin" : ""} />
              </button>
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted border border-border">
                <Shield size={12} strokeWidth={1.5} className="text-muted-foreground" />
                <span className="text-[11px] font-semibold text-muted-foreground">{user?.is_owner ? "Owner" : "Reviewer"}</span>
              </div>
            </div>
          </div>
        </header>
        <main className="p-4 lg:p-8 relative">
          <HoneycombBand top="0" height={200} />
          <div className="relative z-10">{children}</div>
        </main>
      </div>
    </div>
  );
}
