import { CheckCircle2, Clock, PencilLine, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { REVIEW_LABELS, type ReviewStatus } from "@/lib/shared/types";

const STYLE: Record<ReviewStatus, { cls: string; Icon: typeof Clock }> = {
  pending: { cls: "bg-muted border-border text-muted-foreground", Icon: Clock },
  verified: { cls: "bg-patina-500/12 border-patina-500/30 text-patina-300", Icon: CheckCircle2 },
  needs_changes: { cls: "bg-ember-500/12 border-ember-500/30 text-ember-500", Icon: PencilLine },
  rejected: { cls: "bg-destructive/10 border-destructive/25 text-signal-400", Icon: XCircle },
};

export function StatusBadge({ status, className }: { status: ReviewStatus; className?: string }) {
  const { cls, Icon } = STYLE[status] || STYLE.pending;
  return (
    <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap", cls, className)}>
      <Icon size={12} strokeWidth={1.75} />
      {REVIEW_LABELS[status] || status}
    </span>
  );
}
