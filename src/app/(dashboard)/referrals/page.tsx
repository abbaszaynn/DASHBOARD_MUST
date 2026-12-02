"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Building2, CheckCircle2, Loader2, XCircle, Eye, FileText, Inbox } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { api, CaseReferral, Department } from "@/lib/api";
import { isArabicScript } from "@/lib/utils";

const OFFICER_KEY = "sentinel.department_officer";
const OPEN = new Set(["pending", "acknowledged"]);

const STATUS: Record<CaseReferral["status"], { label: string; className: string }> = {
  pending: { label: "New", className: "border-amber-500/40 text-amber-500" },
  acknowledged: { label: "Acknowledged", className: "border-sky-400/40 text-sky-400" },
  action_taken: { label: "Action taken", className: "border-emerald-500/40 text-emerald-500" },
  declined: { label: "Declined", className: "border-border text-muted-foreground" },
};

export default function ReferralsPage() {
  const { toast } = useToast();
  const [referrals, setReferrals] = useState<CaseReferral[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [dept, setDept] = useState<string | null>(null);
  const [view, setView] = useState<"open" | "done">("open");
  const [activeId, setActiveId] = useState<number | null>(null);

  const [officer, setOfficer] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [r, ref] = await Promise.all([api.getReferrals(), api.getLegalReference()]);
    if (!r.error) setReferrals(r.data);
    setDepartments(ref.departments.filter((d) => d.role === "referral"));
    setLoading(false);
  }, []);

  useEffect(() => {
    try {
      setOfficer(localStorage.getItem(OFFICER_KEY) || "");
    } catch {
      /* convenience only */
    }
    load();
  }, [load]);

  const deptById = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);
  const shown = referrals.filter(
    (r) => (!dept || r.department === dept) && (view === "open" ? OPEN.has(r.status) : !OPEN.has(r.status))
  );
  const openCount = (id: string) => referrals.filter((r) => r.department === id && OPEN.has(r.status)).length;

  const open = (id: number) => {
    setActiveId(activeId === id ? null : id);
    setReference("");
    setNotes("");
    setError(null);
  };

  const update = async (r: CaseReferral, status: "acknowledged" | "action_taken" | "declined") => {
    setBusy(status);
    setError(null);
    try {
      localStorage.setItem(OFFICER_KEY, officer.trim());
    } catch {
      /* convenience only */
    }
    const res = await api.updateReferral(r.id, { status, officer, reference, notes });
    setBusy(null);
    if (res.error) {
      setError(res.message || "The update was not recorded.");
      return;
    }
    toast({
      title: STATUS[status].label,
      description: res.closed
        ? `Every department has responded. Case ${r.report_no} is closed.`
        : "Recorded in the case's audit trail.",
    });
    setActiveId(null);
    load();
  };

  const officerOk = officer.trim().length >= 3;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Casework · Departments"
        icon={Building2}
        title="Department Action"
        description="Sanctioned cases, referred to the department responsible under each provision. Each department records what it did — an FIR, an inquiry, a removal — and the case closes when all have responded."
      >
        <div className="flex gap-2">
          <Button variant={view === "open" ? "default" : "outline"} size="sm" onClick={() => setView("open")}>
            Open
          </Button>
          <Button variant={view === "done" ? "default" : "outline"} size="sm" onClick={() => setView("done")}>
            Completed
          </Button>
        </div>
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        <Button variant={dept === null ? "secondary" : "ghost"} size="sm" onClick={() => setDept(null)}>
          All departments
        </Button>
        {departments.map((d) => (
          <Button
            key={d.id}
            variant={dept === d.id ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setDept(d.id)}
            title={d.name}
          >
            {d.short}
            {openCount(d.id) > 0 && (
              <Badge variant="outline" className="ml-1.5 border-amber-500/40 px-1.5 text-[10px] text-amber-500">
                {openCount(d.id)}
              </Badge>
            )}
          </Button>
        ))}
      </div>

      {dept && deptById.get(dept) && (
        <p className="max-w-3xl text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{deptById.get(dept)!.name}.</span>{" "}
          {deptById.get(dept)!.function} {deptById.get(dept)!.notes}
        </p>
      )}

      <div className="space-y-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-md border border-dashed p-10 text-center text-sm text-muted-foreground">
            <Inbox className="h-6 w-6" />
            {view === "open"
              ? "No open referrals. Cases arrive here once the Home Department sanctions them."
              : "No completed referrals yet."}
          </div>
        ) : (
          shown.map((r) => {
            const d = deptById.get(r.department);
            const active = activeId === r.id;
            return (
              <div key={r.id} className={`rounded-md border ${active ? "border-primary/50" : ""} bg-card/40`}>
                <div className="flex flex-wrap items-start gap-3 p-4">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{d?.short ?? r.department}</span>
                      <Badge variant="outline" className={`font-mono text-[10px] uppercase ${STATUS[r.status].className}`}>
                        {STATUS[r.status].label}
                      </Badge>
                      <span className="font-mono text-xs text-primary">{r.report_no}</span>
                      <span className="text-xs text-muted-foreground">
                        referred {format(new Date(r.created_at), "dd MMM yyyy")}
                      </span>
                    </div>
                    <p className={`line-clamp-2 break-words text-sm ${isArabicScript(r.text) ? "urdu-inline" : ""}`}>
                      {r.text}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {r.provisions.map((p) => (
                        <Badge key={p.id} variant="outline" className="text-[10px] font-normal">
                          {p.law.replace(/, \d{4}$/, "")} s.{p.section}
                        </Badge>
                      ))}
                    </div>
                    {(r.reference || r.notes) && (
                      <p className="text-xs text-muted-foreground">
                        {r.officer && <>{r.officer}: </>}
                        {r.reference && <span className="font-mono text-foreground">{r.reference}</span>}
                        {r.reference && r.notes && " — "}
                        {r.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/cases/${r.case_file_id}`}>
                        <FileText className="mr-1.5 h-4 w-4" /> Case file
                      </Link>
                    </Button>
                    {OPEN.has(r.status) && (
                      <Button variant={active ? "secondary" : "outline"} size="sm" onClick={() => open(r.id)}>
                        Record action
                      </Button>
                    )}
                  </div>
                </div>

                {active && (
                  <div className="space-y-3 border-t p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <Label htmlFor={`officer-${r.id}`} className="text-xs text-muted-foreground">
                          Officer
                        </Label>
                        <Input
                          id={`officer-${r.id}`}
                          value={officer}
                          onChange={(e) => setOfficer(e.target.value)}
                          placeholder="Name and rank"
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor={`ref-${r.id}`} className="text-xs text-muted-foreground">
                          {d?.action_label ?? "Reference"} — required for action taken
                        </Label>
                        <Input
                          id={`ref-${r.id}`}
                          value={reference}
                          onChange={(e) => setReference(e.target.value)}
                          placeholder={r.department === "pta" ? "e.g. PTA-RM-2026-0451" : "e.g. FIR 112/2026, PS City"}
                        />
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor={`notes-${r.id}`} className="text-xs text-muted-foreground">
                        Notes — required to decline
                      </Label>
                      <Textarea
                        id={`notes-${r.id}`}
                        rows={2}
                        className="resize-none"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </div>
                    {error && <p className="text-sm text-destructive">{error}</p>}
                    <div className="flex flex-wrap gap-2">
                      {r.status === "pending" && (
                        <Button variant="outline" size="sm" disabled={!!busy || !officerOk} onClick={() => update(r, "acknowledged")}>
                          {busy === "acknowledged" ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Eye className="mr-1.5 h-4 w-4" /> Acknowledge</>}
                        </Button>
                      )}
                      <Button size="sm" disabled={!!busy || !officerOk || !reference.trim()} onClick={() => update(r, "action_taken")}>
                        {busy === "action_taken" ? <Loader2 className="h-4 w-4 animate-spin" /> : <><CheckCircle2 className="mr-1.5 h-4 w-4" /> Action taken</>}
                      </Button>
                      <Button variant="outline" size="sm" className="text-destructive" disabled={!!busy || !officerOk || notes.trim().length < 10} onClick={() => update(r, "declined")}>
                        {busy === "declined" ? <Loader2 className="h-4 w-4 animate-spin" /> : <><XCircle className="mr-1.5 h-4 w-4" /> Decline</>}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
