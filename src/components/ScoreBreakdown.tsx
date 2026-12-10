import type { AtsComponent } from "@/lib/analyser/types";
import { scoreTone } from "./ScoreRing";

/** One bar per ATS component, earned over max. */
export function ScoreBreakdown({ components }: { components: AtsComponent[] }) {
  return (
    <div className="space-y-3">
      {components.map((c) => {
        const pct = c.max ? Math.round((c.score / c.max) * 100) : 0;
        return (
          <div key={c.key}>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <span className="text-body-sm text-foreground">{c.label}</span>
              <span className="numeric text-xs text-muted-foreground">
                <span className="text-foreground">{c.score}</span>/{c.max}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-carbon-input overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: scoreTone(pct), transition: "width 500ms var(--ease-out)" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
