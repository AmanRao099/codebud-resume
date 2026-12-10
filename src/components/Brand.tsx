import Link from "next/link";
import { cn } from "@/lib/utils";

/** MyCodeBud wordmark with the product tag. Same mark and type as the platform's bars. */
export function Brand({ href = "/", size = "md", tag = true, className }: { href?: string; size?: "sm" | "md"; tag?: boolean; className?: string }) {
  return (
    <Link href={href} aria-label="MyCodeBud Resume" className={cn("flex items-center gap-2.5 min-w-0", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo/logo.png" alt="" className={cn("object-contain shrink-0", size === "sm" ? "w-5 h-5" : "w-9 h-9")} />
      <span className="text-sm font-bold tracking-tight text-foreground whitespace-nowrap">
        MYCODE<span className="text-primary">BUD</span>
      </span>
      {tag && (
        <span className="text-label !text-[10px] px-1.5 py-0.5 rounded-sm border border-primary/25 bg-primary/10 text-primary">Resume</span>
      )}
    </Link>
  );
}
