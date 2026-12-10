import { BrainCircuit } from "lucide-react";
import { AI_LEVEL_LABELS } from "@/lib/analyser/ai";
import type { AiExperience } from "@/lib/analyser/types";
import { cn } from "@/lib/utils";

const TONE: Record<AiExperience["level"] | "unchecked", string> = {
  work: "border-patina-500/40 bg-patina-500/10 text-patina-300",
  project: "border-patina-500/30 bg-patina-500/5 text-patina-300",
  skills: "border-ember-500/40 bg-ember-500/10 text-ember-500",
  none: "border-destructive/40 bg-destructive/10 text-signal-400",
  unchecked: "border-border text-muted-foreground",
};

/** The AI shortlisting check at a glance. `level` is null for resumes analysed before it existed. */
export function AiBadge({ level, className }: { level: AiExperience["level"] | null | undefined; className?: string }) {
  const key = level || "unchecked";
  const label = level ? AI_LEVEL_LABELS[level] : "AI not checked";
  const meets = level === "work" || level === "project";
  return (
    <span
      className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-sm border px-2 py-0.5 text-[11px] font-medium", TONE[key], className)}
      title={level ? `AI requirement ${meets ? "met" : "not met"}: ${label}` : "Analysed before the AI check existed. Re-analyse to check it."}
    >
      <BrainCircuit size={12} strokeWidth={1.75} />
      {label}
    </span>
  );
}
