import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Native select in the Machined Hive control style (keyboard and mobile pickers for free). */
function Select({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className={cn("relative", className)}>
      <select
        data-slot="select"
        className="h-9 w-full appearance-none rounded-sm border border-input bg-input/30 pl-3 pr-8 text-sm text-foreground shadow-xs outline-none hover:border-carbon-border-hi mh-focus disabled:opacity-50 [&>option]:bg-popover"
        {...props}
      >
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} />
    </div>
  );
}

export { Select };
