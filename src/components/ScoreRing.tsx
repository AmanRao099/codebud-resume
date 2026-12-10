import { cn } from "@/lib/utils";

/** Score out of 100 as a brass ring. Colour shifts by band so a glance reads it. */
export function scoreTone(score: number) {
  return score >= 85 ? "var(--patina-300)" : score >= 70 ? "var(--brass-500)" : score >= 50 ? "var(--ember-500)" : "var(--signal-400)";
}

export function ScoreRing({ score, size = 132, label, sub, className }: { score: number; size?: number; label?: string; sub?: string; className?: string }) {
  const stroke = Math.max(6, Math.round(size / 14));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score)) / 100;
  return (
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }} role="img" aria-label={`Score ${score} out of 100${label ? `, ${label}` : ""}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--carbon-border)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={scoreTone(score)}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${c * pct} ${c}`}
          style={{ transition: "stroke-dasharray 600ms var(--ease-out)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="numeric font-semibold text-foreground" style={{ fontSize: size * 0.27, lineHeight: 1 }}>{score}</span>
        {label && <span className="text-label !text-[10px] mt-1.5" style={{ color: scoreTone(score) }}>{label}</span>}
        {sub && <span className="text-[10px] text-muted-foreground mt-0.5">{sub}</span>}
      </div>
    </div>
  );
}
