"use client";

import { AlertTriangle, Check, CircleAlert, Info, ShieldAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Caption, CaptionArea, CaptionTone } from "@/lib/analyser/types";
import type { CaptionCheck } from "@/lib/shared/types";

const TONE: Record<CaptionTone, { Icon: typeof Info; cls: string }> = {
  good: { Icon: Check, cls: "text-patina-300" },
  info: { Icon: Info, cls: "text-steel-500" },
  warn: { Icon: AlertTriangle, cls: "text-ember-500" },
  bad: { Icon: CircleAlert, cls: "text-signal-400" },
};

export const AREA_LABELS: Record<CaptionArea, string> = {
  integrity: "Integrity",
  ai: "AI experience (shortlist requirement)",
  readability: "Readability",
  contact: "Contact",
  sections: "Sections",
  education: "Education",
  skills: "Skills",
  impact: "Impact",
  format: "Format",
};
const AREA_ORDER: CaptionArea[] = ["integrity", "ai", "readability", "contact", "sections", "education", "skills", "impact", "format"];

/**
 * Analyser captions grouped by area. With `checks` + `onCheck` each caption
 * gets the reviewer's confirm / incorrect toggle.
 */
export function CaptionList({
  captions,
  checks,
  onCheck,
  compact,
}: {
  captions: Caption[];
  checks?: Record<string, CaptionCheck>;
  onCheck?: (key: string, value: CaptionCheck | null) => void;
  compact?: boolean;
}) {
  const groups = AREA_ORDER.map((area) => ({ area, items: captions.filter((c) => c.area === area) })).filter((g) => g.items.length);
  return (
    <div className="space-y-4">
      {groups.map(({ area, items }) => (
        <div key={area}>
          <p className="text-label mb-2 flex items-center gap-1.5">
            {area === "integrity" && <ShieldAlert size={12} strokeWidth={1.75} />}
            {AREA_LABELS[area]}
          </p>
          <ul className="space-y-1.5">
            {items.map((c) => {
              const { Icon, cls } = TONE[c.tone];
              const mark = checks?.[c.key];
              return (
                <li
                  key={c.key}
                  className={cn(
                    "flex items-start gap-2.5 rounded-md border px-3",
                    compact ? "py-1.5" : "py-2",
                    mark === "confirmed" ? "border-patina-500/30 bg-patina-500/5" : mark === "incorrect" ? "border-destructive/30 bg-destructive/5" : "border-border bg-card/40",
                  )}
                >
                  <Icon size={14} strokeWidth={2} className={cn("mt-0.5 shrink-0", cls)} />
                  <span className={cn("flex-1 min-w-0 text-body-sm break-words", mark === "incorrect" && "line-through decoration-signal-400/60 text-muted-foreground")}>{c.text}</span>
                  {onCheck && (
                    <span className="flex items-center gap-1 shrink-0 -my-0.5">
                      <button
                        type="button"
                        onClick={() => onCheck(c.key, mark === "confirmed" ? null : "confirmed")}
                        aria-pressed={mark === "confirmed"}
                        title="Confirmed: the resume agrees"
                        className={cn("size-6 rounded-sm border flex items-center justify-center mh-focus", mark === "confirmed" ? "bg-patina-500 border-patina-500 text-carbon-canvas" : "border-border text-muted-foreground hover:text-patina-300 hover:border-patina-500/40")}
                      >
                        <Check size={13} strokeWidth={2.25} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onCheck(c.key, mark === "incorrect" ? null : "incorrect")}
                        aria-pressed={mark === "incorrect"}
                        title="Incorrect: the analyser got this wrong"
                        className={cn("size-6 rounded-sm border flex items-center justify-center mh-focus", mark === "incorrect" ? "bg-signal-500 border-signal-500 text-carbon-canvas" : "border-border text-muted-foreground hover:text-signal-400 hover:border-destructive/40")}
                      >
                        <X size={13} strokeWidth={2.25} />
                      </button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
