"use client";

/*
 * Small chart pieces for the overview. One series each, so no legend: one
 * hue (brass) for magnitude, values written beside the marks in text ink,
 * 4px rounded data ends, a 2px gap between bars, and a native tooltip on
 * every mark (the hit target is the whole row/column, not the mark).
 */

export function HBars({ rows, max, unit = "", empty = "No data yet." }: { rows: { label: string; n: number; title?: string }[]; max?: number; unit?: string; empty?: string }) {
  if (!rows.length) return <p className="text-body-sm text-muted-foreground">{empty}</p>;
  const top = max ?? Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label} title={r.title ?? `${r.label}: ${r.n}${unit}`} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 rounded-sm hover:bg-accent/30 px-1 -mx-1">
          <span className="text-body-sm truncate">{r.label}</span>
          <span className="h-2 rounded-full bg-carbon-input overflow-hidden">
            <span className="block h-full rounded-[4px] bg-brass-500" style={{ width: `${Math.max(r.n ? 2 : 0, (r.n / top) * 100)}%` }} />
          </span>
          <span className="numeric text-xs text-foreground w-10 text-right">{r.n}{unit}</span>
        </li>
      ))}
    </ul>
  );
}

export function Columns({ cols, height = 120, caption }: { cols: { label: string; n: number; title?: string }[]; height?: number; caption?: string }) {
  const top = Math.max(1, ...cols.map((c) => c.n));
  return (
    <figure>
      <div className="flex items-end gap-[2px] border-b border-carbon-border" style={{ height }}>
        {cols.map((c) => (
          <div key={c.label} title={c.title ?? `${c.label}: ${c.n}`} className="group flex-1 h-full flex flex-col justify-end items-center hover:bg-accent/30 rounded-t-sm">
            <span className="numeric text-[10px] text-muted-foreground group-hover:text-foreground mb-1">{c.n || ""}</span>
            <span className="w-full max-w-10 rounded-t-[4px] bg-brass-500" style={{ height: `${(c.n / top) * (height - 18)}px`, minHeight: c.n ? 2 : 0 }} />
          </div>
        ))}
      </div>
      <div className="flex gap-[2px] mt-1.5">
        {cols.map((c) => (
          <span key={c.label} className="flex-1 text-center numeric text-[10px] text-muted-foreground truncate">{c.label}</span>
        ))}
      </div>
      {caption && <figcaption className="text-xs text-muted-foreground mt-2">{caption}</figcaption>}
    </figure>
  );
}
