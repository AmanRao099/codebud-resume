"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LogOut, Settings } from "lucide-react";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";

/** Avatar + dropdown, as the platform's NavUserCluster / sidebar profile draws it. */
export function UserMenu({ name, email, settingsHref, collapsed, side = "bottom" }: { name: string; email: string; settingsHref: string; collapsed?: boolean; side?: "top" | "bottom" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function signOut() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    window.location.href = "/login";
  }

  const initial = (name || email || "?").trim().charAt(0).toUpperCase();
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={cn("w-full flex items-center gap-3 rounded-md p-2 hover:bg-accent/50 outline-none mh-focus", collapsed && "justify-center")}
      >
        <span className="w-8 h-8 rounded-md bg-primary flex items-center justify-center text-xs font-bold text-primary-foreground shrink-0">{initial}</span>
        {!collapsed && (
          <span className="flex-1 text-left min-w-0">
            <span className="block text-[13px] font-medium text-foreground truncate">{name}</span>
            <span className="block text-[11px] text-muted-foreground/70 truncate">{email}</span>
          </span>
        )}
      </button>
      {open && (
        <div
          role="menu"
          className={cn(
            "absolute z-50 w-56 rounded-lg border bg-popover p-1 shadow-elev-3",
            side === "top" ? "bottom-full mb-2 left-0" : "top-full mt-2 right-0",
          )}
        >
          <Link role="menuitem" href={settingsHref} onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-sm px-2.5 py-2 text-sm hover:bg-accent mh-focus">
            <Settings size={15} strokeWidth={1.5} /> Settings
          </Link>
          <button role="menuitem" onClick={signOut} className="w-full flex items-center gap-2 rounded-sm px-2.5 py-2 text-sm text-signal-400 hover:bg-destructive/10 mh-focus">
            <LogOut size={15} strokeWidth={1.5} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
