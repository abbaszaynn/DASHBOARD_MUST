"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { DashboardCard } from "@/components/dashboard-card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Scale, AlertTriangle, Landmark, Building2, Workflow, Trash2, Gavel } from "lucide-react";
import { api, Department, LegalProvision } from "@/lib/api";

const CHAIN = [
  { step: "Detect", who: "Classifier", body: "Flags hate or offensive content in Urdu, Roman Urdu or English. Advisory only." },
  { step: "Review", who: "Reviewer", body: "Reads the content, ticks the provisions it meets, records findings — or dismisses it." },
  { step: "Report", who: "System", body: "Issues a numbered case report, frozen, with a SHA-256 hash of the evidence." },
  { step: "Sanction", who: "Home Department", body: "Approves, returns or refuses. For PPC 153-A, 295-A and 505 this is the authorisation CrPC s.196 requires." },
  { step: "Act", who: "Departments", body: "GB Police, CTD, NCCIA or PTA each record an FIR, inquiry or removal — or decline with reasons." },
  { step: "Close", who: "System", body: "The case closes with its outcome once every department has responded." },
];

function ProvisionCard({ p, departments }: { p: LegalProvision; departments: Department[] }) {
  const dept = departments.find((d) => d.id === p.department);
  return (
    <div className="space-y-2 rounded-md border bg-card/50 p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">
          {p.law.replace(/, \d{4}$/, "")} <span className="font-mono">s.{p.section}</span>
        </p>
        <div className="flex flex-wrap gap-1">
          {p.categories.map((c) => (
            <Badge key={c} variant="outline" className="text-[10px] uppercase">
              {c}
            </Badge>
          ))}
        </div>
      </div>
      <p className="font-medium text-foreground/90">{p.title}</p>
      <p className="text-xs leading-relaxed text-muted-foreground">{p.summary}</p>
      <div className="flex flex-wrap gap-1.5 pt-1">
        {p.requires_sanction ? (
          <Badge variant="outline" className="border-sky-400/40 text-[10px] text-sky-400">
            Sanction required · CrPC s.196
          </Badge>
        ) : (
          p.kind === "offence" && (
            <Badge variant="outline" className="text-[10px] text-muted-foreground">
              No prior sanction
            </Badge>
          )
        )}
        {dept && (
          <Badge variant="outline" className="border-violet-400/40 text-[10px] text-violet-400">
            → {dept.short}
          </Badge>
        )}
        {p.penalty && (
          <Badge variant="outline" className="text-[10px]">
            {p.penalty}
          </Badge>
        )}
        {p.keyword_groups.length > 0 && (
          <Badge variant="secondary" className="text-[10px] font-normal">
            Suggested on: {p.keyword_groups.join(", ").replace(/_/g, " ")}
            {p.also_requires ? ` + ${p.also_requires.join("/")}` : ""}
          </Badge>
        )}
      </div>
      {p.notes && <p className="text-[11px] italic text-muted-foreground">{p.notes}</p>}
      {p.source && <p className="text-[10px] text-muted-foreground/70">Source: {p.source}</p>}
    </div>
  );
}

export default function LegalFrameworkPage() {
  const [provisions, setProvisions] = useState<LegalProvision[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getLegalReference().then((r) => {
      if (!r.error) {
        setProvisions(r.data);
        setDepartments(r.departments);
      }
      setLoading(false);
    });
  }, []);

  const offences = provisions.filter((p) => p.kind === "offence");
  const removal = provisions.filter((p) => p.kind === "removal");
  const rights = provisions.filter((p) => p.kind === "right");
  const note = provisions.find((p) => p.kind === "note");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governance"
        icon={Scale}
        title="Legal Framework"
        description="The law every case is mapped against, who must authorise action, and which department acts. Suggestions are a drafting aid; a reviewer selects the provisions and a sanctioning officer approves them."
      />

      <DashboardCard title="From detection to lawful action" icon={Workflow}>
        <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          {CHAIN.map((c, i) => (
            <li key={c.step} className="rounded-md border bg-background/40 p-3">
              <span className="font-mono text-[10px] tracking-widest text-primary">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-1 text-sm font-semibold">{c.step}</p>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{c.who}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{c.body}</p>
            </li>
          ))}
        </ol>
      </DashboardCard>

      {note && (
        <div className="flex items-start gap-3 rounded-md border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <div className="min-w-0 space-y-1">
            <p className="font-semibold text-amber-500">{note.title}</p>
            <p className="text-muted-foreground">{note.summary}</p>
            <p className="text-muted-foreground">{note.notes}</p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 w-full" />)}
        </div>
      ) : (
        <>
          <DashboardCard title={`Offences (${offences.length})`} icon={Gavel}>
            <div className="grid gap-3 md:grid-cols-2">
              {offences.map((p) => <ProvisionCard key={p.id} p={p} departments={departments} />)}
            </div>
          </DashboardCard>

          <div className="grid gap-6 lg:grid-cols-2">
            <DashboardCard title="Removal of content" icon={Trash2}>
              <div className="space-y-3">
                {removal.map((p) => <ProvisionCard key={p.id} p={p} departments={departments} />)}
              </div>
            </DashboardCard>
            <DashboardCard title="Rights weighed on every case" icon={Landmark}>
              <div className="space-y-3">
                {rights.map((p) => <ProvisionCard key={p.id} p={p} departments={departments} />)}
              </div>
            </DashboardCard>
          </div>

          <DashboardCard title="Who acts" icon={Building2}>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {departments.map((d) => (
                <div key={d.id} className="space-y-1.5 rounded-md border bg-card/50 p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{d.name}</p>
                    {d.role === "sanctioning_authority" && (
                      <Badge variant="outline" className="border-sky-400/40 text-[10px] text-sky-400">
                        Sanctioning authority
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">{d.function}</p>
                  {d.notes && <p className="text-[11px] italic text-muted-foreground">{d.notes}</p>}
                </div>
              ))}
            </div>
          </DashboardCard>
        </>
      )}
    </div>
  );
}
