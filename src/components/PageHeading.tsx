/** Page title block, as the platform's admin content area draws it. */
export function PageHeading({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-xl font-bold text-foreground">{title}</h2>
        {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, accent }: { label: string; value: React.ReactNode; hint?: React.ReactNode; accent?: boolean }) {
  return (
    <div className="rounded-xl border bg-card px-5 py-4 shadow-elev-1 hover:border-carbon-border-hi">
      <p className="section-label">{label}</p>
      <p className={`numeric text-2xl font-semibold mt-2 ${accent ? "text-primary" : "text-foreground"}`}>{value}</p>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "success"; children: React.ReactNode }) {
  const cls =
    tone === "error"
      ? "border-destructive/30 bg-destructive/10 text-signal-400"
      : tone === "success"
        ? "border-patina-500/30 bg-patina-500/10 text-patina-300"
        : "border-border bg-muted text-muted-foreground";
  return <div role={tone === "error" ? "alert" : "status"} className={`rounded-md border px-3.5 py-2.5 text-body-sm ${cls}`}>{children}</div>;
}
