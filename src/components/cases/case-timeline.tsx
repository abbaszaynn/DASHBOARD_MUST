import { format } from "date-fns";
import type { CaseEvent } from "@/lib/api";

const LABELS: Record<string, string> = {
  confirmed: "Confirmed by reviewer",
  report_issued: "Case report issued",
  returned: "Returned to reviewer",
  sanctioned: "Sanctioned",
  rejected: "Sanction refused",
  referred: "Referred",
  referral_acknowledged: "Referral acknowledged",
  referral_action_taken: "Action taken",
  referral_declined: "Department declined",
  closed: "Case closed",
  dismissed: "Dismissed by reviewer",
  reopened: "Reopened",
};

const TONE: Record<string, string> = {
  confirmed: "bg-sky-400",
  sanctioned: "bg-violet-400",
  referral_action_taken: "bg-emerald-500",
  closed: "bg-emerald-500",
  rejected: "bg-destructive",
  dismissed: "bg-muted-foreground",
  returned: "bg-amber-500",
  referral_declined: "bg-amber-500",
};

/** The audit trail: every decision, who made it and when. */
export function CaseTimeline({ events }: { events: CaseEvent[] }) {
  if (events.length === 0) {
    return <p className="text-sm text-muted-foreground">No decisions recorded yet. The case is waiting for a reviewer.</p>;
  }
  return (
    <ol className="relative space-y-4 border-l border-border pl-5">
      {events.map((e) => (
        <li key={e.id} className="relative">
          <span
            className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-background ${TONE[e.action] ?? "bg-primary"}`}
            aria-hidden
          />
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="text-sm font-medium">{LABELS[e.action] ?? e.action}</p>
            <time className="font-mono text-[11px] text-muted-foreground">
              {format(new Date(e.created_at), "dd MMM yyyy, HH:mm")}
            </time>
          </div>
          {e.actor && e.actor !== "system" && <p className="text-xs text-muted-foreground">{e.actor}</p>}
          {e.notes && <p className="mt-1 break-words text-sm text-foreground/85">{e.notes}</p>}
        </li>
      ))}
    </ol>
  );
}
