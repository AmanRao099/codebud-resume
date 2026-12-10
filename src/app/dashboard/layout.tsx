"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, Settings } from "lucide-react";
import { Brand } from "@/components/Brand";
import { UserMenu } from "@/components/UserMenu";
import { useApi } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/lib/shared/types";

const NAV = [
  { href: "/dashboard", label: "My Resume", Icon: FileText },
  { href: "/dashboard/settings", label: "Settings", Icon: Settings },
];

/** Student shell: the platform's dashboard top bar, centred nav and user cluster. */
export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data } = useApi<{ user: SessionUser }>("/api/me");
  return (
    <div className="min-h-screen">
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="relative h-16 flex items-center justify-between px-4 lg:px-8">
          <Brand href="/dashboard" />
          <nav className="hidden md:flex items-center gap-1 md:absolute md:left-1/2 md:-translate-x-1/2">
            {NAV.map(({ href, label, Icon }) => {
              const active = path === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "flex items-center gap-2 px-3.5 py-2 rounded-md text-[13px] font-medium border border-transparent",
                    active ? "text-primary bg-primary/10 border-primary/15" : "text-muted-foreground hover:text-foreground hover:bg-accent/50",
                  )}
                >
                  <Icon size={16} strokeWidth={1.5} />
                  {label}
                </Link>
              );
            })}
          </nav>
          {data?.user && (
            <>
              {/* Avatar only on phones: the name would run into the brand. */}
              <div className="sm:hidden">
                <UserMenu name={data.user.name} email={data.user.email} settingsHref="/dashboard/settings" collapsed />
              </div>
              <div className="hidden sm:block w-60">
                <UserMenu name={data.user.name} email={data.user.email} settingsHref="/dashboard/settings" />
              </div>
            </>
          )}
        </div>
        <nav className="md:hidden flex items-center gap-1 px-4 pb-2">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[13px] font-medium", path === href ? "text-primary bg-primary/10" : "text-muted-foreground")}>
              <Icon size={14} strokeWidth={1.5} /> {label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="pt-28 md:pt-16">{children}</div>
    </div>
  );
}
