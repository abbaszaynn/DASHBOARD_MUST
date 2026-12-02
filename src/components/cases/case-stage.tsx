import { Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { CaseStage } from "@/lib/api";

export const STAGE_META: Record<CaseStage, { label: string; className: string }> = {
  review: { label: "Awaiting review", className: "border-amber-500/40 text-amber-500" },
  sanction: { label: "Awaiting sanction", className: "border-sky-400/40 text-sky-400" },
  referred: { label: "With departments", className: "border-violet-400/40 text-violet-400" },
  closed: { label: "Closed — action taken", className: "border-emerald-500/40 text-emerald-500" },
  dismissed: { label: "Dismissed", className: "border-border text-muted-foreground" },
  rejected: { label: "Sanction refused", className: "border-destructive/40 text-destructive" },
};

export function StageBadge({ stage, className }: { stage: CaseStage; className?: string }) {
  const meta = STAGE_META[stage] ?? STAGE_META.review;
  return (
    <Badge variant="outline" className={cn("whitespace-nowrap font-mono text-[10px] uppercase", meta.className, className)}>
      {meta.label}
    </Badge>
  );
}

const STEPS = ["Flagged", "Review", "Report", "Sanction", "Departments", "Closed"] as const;

// Index of the step a case is currently waiting on; earlier steps are done.
const CURRENT: Record<CaseStage, number> = {
  review: 1,
  sanction: 3,
  referred: 4,
  closed: 6,
  dismissed: 1,
  rejected: 3,
};

/** Where a case sits in the chain from detection to lawful action. */
export function WorkflowSteps({ stage, className }: { stage: CaseStage; className?: string }) {
  const current = CURRENT[stage] ?? 1;
  const stopped = stage === "dismissed" || stage === "rejected";
  return (
    <ol className={cn("flex flex-wrap items-center gap-y-2", className)} aria-label="Case progress">
      {STEPS.map((step, i) => {
        const done = i < current;
        const here = i === current && !stopped;
        const halted = stopped && i === current;
        return (
          <li key={step} className="flex items-center">
            <span
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider",
                done && "border-emerald-500/40 bg-emerald-500/10 text-emerald-500",
                here && "border-primary/60 bg-primary/10 text-primary",
                halted && "border-destructive/40 bg-destructive/10 text-destructive",
                !done && !here && !halted && "border-border text-muted-foreground/60"
              )}
              aria-current={here ? "step" : undefined}
            >
              {done && <Check className="h-3 w-3" />}
              {halted && <X className="h-3 w-3" />}
              {halted ? (stage === "dismissed" ? "Dismissed" : "Refused") : step}
            </span>
            {i < STEPS.length - 1 && <span className="mx-1 h-px w-3 bg-border" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
