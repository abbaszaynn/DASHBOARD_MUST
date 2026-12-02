"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  Stamp,
  CheckCircle2,
  Undo2,
  XCircle,
  Loader2,
  FileText,
  ArrowRight,
  Landmark,
  Inbox,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { DashboardCard } from "@/components/dashboard-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { api, CaseDossier, CaseListItem } from "@/lib/api";
import { isArabicScript } from "@/lib/utils";
import { StageBadge } from "@/components/cases/case-stage";

const OFFICER_KEY = "sentinel.officer";
const DECIDED = new Set(["referred", "closed", "rejected"]);

function stored(key: string, fallback = "") {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

export default function SanctionsPage() {
  const { toast } = useToast();
  const [cases, setCases] = useState<CaseListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"pending" | "decided">("pending");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [dossier, setDossier] = useState<CaseDossier | null>(null);

  const [officer, setOfficer] = useState("");
  const [designation, setDesignation] = useState("Home Secretary");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await api.getCases();
    if (!r.error) setCases(r.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    setOfficer(stored(OFFICER_KEY));
    load();
  }, [load]);

  const pending = useMemo(() => cases.filter((c) => c.stage === "sanction"), [cases]);
  const decided = useMemo(() => cases.filter((c) => DECIDED.has(c.stage) && c.report_no), [cases]);
  const list = tab === "pending" ? pending : decided;

  useEffect(() => {
    if (selectedId === null || !list.some((c) => c.id === selectedId)) {
      setSelectedId(list[0]?.id ?? null);
    }
  }, [list, selectedId]);

  useEffect(() => {
    if (selectedId === null) {
      setDossier(null);
      return;
    }
    let cancelled = false;
    setDossier(null);
    setError(null);
    setNotes("");
    api.getCaseDossier(selectedId).then((d) => {
      if (!cancelled && !d.error) setDossier(d);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const decide = async (decision: "approve" | "return" | "reject") => {
    if (!dossier) return;
    setBusy(decision);
    setError(null);
    try {
      localStorage.setItem(OFFICER_KEY, officer.trim());
    } catch {
      /* convenience only */
    }
    const r = await api.sanctionCase(dossier.case.id, { decision, officer, designation, notes });
    setBusy(null);
    if (r.error) {
      setError(r.message || "The decision was not recorded.");
      return;
    }
    toast({
      title:
        decision === "approve"
          ? "Sanctioned and referred"
          : decision === "return"
          ? "Returned to the reviewer"
          : "Sanction refused",
      description:
        decision === "approve" ? `Referred to ${r.referrals?.join(", ")}.` : "Recorded in the case's audit trail.",
    });
    setSelectedId(null);
    load();
  };

  const report = dossier?.reports.slice(-1)[0]?.content;
  const isPending = dossier?.case.stage === "sanction";
  const officerOk = officer.trim().length >= 3;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Casework · Home Department"
        icon={Stamp}
        title="Authority Sanction"
        description="Cases a reviewer has confirmed, with their report. Approval authorises referral to the departments — and for PPC 153-A, 295-A and 505 it is the Government authorisation that CrPC s.196 requires before any prosecution."
      >
        <div className="flex gap-2">
          <Button variant={tab === "pending" ? "default" : "outline"} size="sm" onClick={() => setTab("pending")}>
            Awaiting sanction ({pending.length})
          </Button>
          <Button variant={tab === "decided" ? "default" : "outline"} size="sm" onClick={() => setTab("decided")}>
            Decided ({decided.length})
          </Button>
        </div>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-2">
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
          ) : list.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
              <Inbox className="h-6 w-6" />
              {tab === "pending"
                ? "No cases are waiting for sanction. Cases arrive here when a reviewer confirms one in the Review Queue."
                : "No sanction decisions yet."}
            </div>
          ) : (
            list.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`w-full rounded-md border p-3 text-left transition-colors ${
                  c.id === selectedId ? "border-primary/60 bg-primary/5" : "bg-card/40 hover:border-primary/30"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-primary">{c.report_no}</span>
                  <StageBadge stage={c.stage} />
                </div>
                <p className={`mt-1.5 line-clamp-2 break-words text-sm ${isArabicScript(c.text) ? "urdu-inline" : ""}`}>
                  {c.text}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                  {c.selected_provisions.slice(0, 3).map((p) => (
                    <Badge key={p.id} variant="outline" className="font-mono text-[10px]">
                      {p.section}
                    </Badge>
                  ))}
                  <span>· reviewed by {c.reviewer}</span>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="min-w-0">
          {selectedId !== null && !dossier ? (
            <Skeleton className="h-[480px] w-full" />
          ) : dossier && report ? (
            <DashboardCard
              title={`Case report ${report.report_no}`}
              description={`Issued ${format(new Date(report.issued_at), "dd MMM yyyy, HH:mm")} · ${report.classification}`}
              icon={FileText}
            >
              <div className="space-y-5 text-sm">
                <div>
                  <p className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">Content</p>
                  <p
                    className={`break-words rounded-md border bg-muted/30 p-3 ${
                      isArabicScript(report.evidence.text) ? "urdu-text" : ""
                    }`}
                  >
                    {report.evidence.text}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {report.evidence.author || "Unknown author"}
                    {report.evidence.page ? ` · ${report.evidence.page}` : ""}
                    {report.case.district && report.case.district !== "Unknown" ? ` · ${report.case.district}` : ""}
                    {` · model: ${report.assessment.category} ${report.assessment.confidence?.toFixed(1)}%`}
                  </p>
                </div>

                <div>
                  <p className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">
                    Reviewer&apos;s findings — {report.finding.reviewer}
                  </p>
                  <p className="break-words">{report.finding.text}</p>
                </div>

                <div>
                  <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Legal basis</p>
                  <ul className="space-y-1.5">
                    {report.provisions.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-baseline gap-x-2 rounded border bg-card/40 p-2">
                        <span className="font-medium">
                          {p.law.replace(/, \d{4}$/, "")} s.{p.section}
                        </span>
                        <span className="text-muted-foreground">{p.title}</span>
                        {p.requires_sanction && (
                          <Badge variant="outline" className="ml-auto border-sky-400/40 text-[10px] text-sky-400">
                            CrPC s.196
                          </Badge>
                        )}
                      </li>
                    ))}
                  </ul>
                  {report.rights_weighed.length > 0 && (
                    <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
                      <Landmark className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Weighed against {report.rights_weighed.map((r) => r.section).join(" and ")} of the Constitution.
                    </p>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
                    On approval, referred to
                  </p>
                  <div className="space-y-1.5">
                    {report.recommended_referrals.map((r) => (
                      <div key={r.department} className="flex items-start gap-2 text-xs">
                        <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
                        <span>
                          <span className="font-medium text-foreground">{r.department_name}</span>
                          <span className="text-muted-foreground"> — {r.action}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {report.jurisdiction_action && (
                  <p className="rounded-md border border-dashed border-amber-500/40 bg-amber-500/5 p-2.5 text-xs text-muted-foreground">
                    <span className="font-medium text-amber-500">Jurisdiction: </span>
                    {report.jurisdiction_action}
                  </p>
                )}

                {isPending ? (
                  <div className="space-y-3 border-t pt-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <Label htmlFor="officer" className="text-xs text-muted-foreground">
                          Sanctioning officer
                        </Label>
                        <Input id="officer" value={officer} onChange={(e) => setOfficer(e.target.value)} placeholder="Full name" />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="designation" className="text-xs text-muted-foreground">
                          Designation
                        </Label>
                        <Input id="designation" value={designation} onChange={(e) => setDesignation(e.target.value)} />
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="sanction-notes" className="text-xs text-muted-foreground">
                        Remarks — required to return or refuse
                      </Label>
                      <Textarea
                        id="sanction-notes"
                        rows={2}
                        className="resize-none"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </div>
                    {error && <p className="text-sm text-destructive">{error}</p>}
                    <div className="grid gap-2 sm:grid-cols-3">
                      <Button onClick={() => decide("approve")} disabled={!!busy || !officerOk || !designation.trim()}>
                        {busy === "approve" ? <Loader2 className="h-4 w-4 animate-spin" /> : <><CheckCircle2 className="mr-2 h-4 w-4" /> Approve &amp; refer</>}
                      </Button>
                      <Button variant="outline" onClick={() => decide("return")} disabled={!!busy || !officerOk || notes.trim().length < 10}>
                        {busy === "return" ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Undo2 className="mr-2 h-4 w-4" /> Return</>}
                      </Button>
                      <Button variant="outline" className="text-destructive" onClick={() => decide("reject")} disabled={!!busy || !officerOk || notes.trim().length < 10}>
                        {busy === "reject" ? <Loader2 className="h-4 w-4 animate-spin" /> : <><XCircle className="mr-2 h-4 w-4" /> Refuse</>}
                      </Button>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      The officer who reviewed a case cannot also sanction it.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 border-t pt-4">
                    {dossier.sanctions.slice(-1).map((s) => (
                      <p key={s.id} className="text-sm">
                        <span className="capitalize">{s.decision === "approve" ? "Sanctioned" : s.decision === "reject" ? "Refused" : "Returned"}</span>{" "}
                        by {s.officer}
                        {s.designation ? `, ${s.designation}` : ""} on {format(new Date(s.created_at), "dd MMM yyyy")}
                        {s.notes ? ` — “${s.notes}”` : ""}
                      </p>
                    ))}
                  </div>
                )}

                <Button asChild variant="ghost" size="sm" className="px-0">
                  <Link href={`/cases/${dossier.case.id}`}>
                    <FileText className="mr-2 h-4 w-4" /> Open full case file
                  </Link>
                </Button>
              </div>
            </DashboardCard>
          ) : null}
        </div>
      </div>
    </div>
  );
}
