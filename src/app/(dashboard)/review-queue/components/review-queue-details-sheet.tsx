"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import {
  Scale,
  Users,
  Loader2,
  CheckCircle2,
  XCircle,
  Gavel,
  AlertTriangle,
  ExternalLink,
  Landmark,
  ArrowRight,
  FileText,
  Undo2,
} from "lucide-react";
import {
  api,
  CaseDossier,
  Department,
  LegalMatch,
  LegalProvision,
  ReviewQueueItem,
} from "@/lib/api";
import { isArabicScript } from "@/lib/utils";
import { StageBadge, WorkflowSteps } from "@/components/cases/case-stage";

type Props = {
  item: ReviewQueueItem;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onDecided: () => void;
};

const MIN_FINDINGS = 20;
const MIN_REASON = 10;
const REVIEWER_KEY = "sentinel.reviewer";

const BASIS_TEXT: Record<string, string> = {
  keywords: "Matched words",
  category: "Category only — confirm a religious, sectarian or racial group is targeted",
  online: "Available for any unlawful online content",
};

function readReviewer() {
  try {
    return localStorage.getItem(REVIEWER_KEY) || "";
  } catch {
    return "";
  }
}

export default function ReviewQueueDetailsSheet({ item, isOpen, onOpenChange, onDecided }: Props) {
  const { toast } = useToast();
  const [dossier, setDossier] = useState<CaseDossier | null>(null);
  const [reference, setReference] = useState<LegalProvision[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [reviewer, setReviewer] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState<"confirm" | "dismiss" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setDossier(null);
    setLoadError(null);
    setError(null);
    setNotes("");
    setReviewer(readReviewer());
    Promise.all([api.getCaseDossier(item.case_file_id), api.getLegalReference()]).then(([d, ref]) => {
      if (cancelled) return;
      if (d.error) {
        setLoadError(d.message);
        return;
      }
      setDossier(d);
      setSelected(new Set(d.suggestions.filter((s) => s.preselect).map((s) => s.id)));
      setReference(ref.data);
      setDepartments(ref.departments);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, item.case_file_id]);

  const deptName = (id?: string) => departments.find((d) => d.id === id)?.short ?? id ?? "";
  const byId = useMemo(() => new Map(reference.map((p) => [p.id, p])), [reference]);

  const suggestionIds = new Set(dossier?.suggestions.map((s) => s.id));
  const extraOptions = reference.filter(
    (p) => (p.kind === "offence" || p.kind === "removal") && !suggestionIds.has(p.id)
  );
  const extras: LegalMatch[] = [...selected]
    .filter((id) => !suggestionIds.has(id) && byId.has(id))
    .map((id) => {
      const p = byId.get(id)!;
      return {
        id: p.id, kind: p.kind as "offence" | "removal", law: p.law, section: p.section, title: p.title,
        jurisdiction: p.jurisdiction ?? null, department: p.department, requires_sanction: p.requires_sanction,
        matched_keywords: [], confidence: 0, notes: p.notes,
      };
    });

  const chosen = [...selected].map((id) => byId.get(id)).filter(Boolean) as LegalProvision[];
  const routing = [...new Set(chosen.map((p) => p.department).filter(Boolean))] as string[];
  const needsSanction = chosen.filter((p) => p.requires_sanction);

  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const submit = async (decision: "confirm" | "dismiss") => {
    setSubmitting(decision);
    setError(null);
    try {
      localStorage.setItem(REVIEWER_KEY, reviewer.trim());
    } catch {
      /* convenience only */
    }
    const r = await api.reviewCase(item.case_file_id, {
      decision,
      reviewer,
      notes,
      provisions: decision === "confirm" ? [...selected] : [],
    });
    setSubmitting(null);
    if (r.error) {
      setError(r.message || "The decision was not recorded.");
      return;
    }
    toast({
      title: decision === "confirm" ? `Report ${r.report_no} issued` : "Case dismissed",
      description:
        decision === "confirm"
          ? "Sent to the Home Department for sanction."
          : "The reason has been recorded in the case's audit trail.",
    });
    onDecided();
    onOpenChange(false);
  };

  const c = dossier?.case;
  const src = dossier?.source;
  const lastReturn = dossier?.events.filter((e) => e.action === "returned").slice(-1)[0];
  const isReview = c?.stage === "review";
  const nameOk = reviewer.trim().length >= 3 && !reviewer.trim().toLowerCase().startsWith("anonymous");

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader className="space-y-3">
          <SheetTitle className="flex flex-wrap items-center gap-2">
            <Gavel className="h-5 w-5" /> Case #{item.case_file_id}
            {c && <StageBadge stage={c.stage} />}
          </SheetTitle>
          <SheetDescription>
            Select the provisions that apply and record your findings. Confirming issues a case report to the
            Home Department; nothing is acted on until it is sanctioned.
          </SheetDescription>
          {c && <WorkflowSteps stage={c.stage} />}
        </SheetHeader>

        {loadError && <p className="mt-6 text-sm text-destructive">{loadError}</p>}
        {!dossier && !loadError && (
          <div className="mt-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
          </div>
        )}

        {dossier && c && (
          <div className="space-y-6 py-6">
            {lastReturn && isReview && (
              <div className="flex items-start gap-3 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
                <Undo2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <div className="min-w-0">
                  <p className="font-medium text-amber-500">Returned by {lastReturn.actor}</p>
                  <p className="mt-1 break-words text-muted-foreground">{lastReturn.notes}</p>
                </div>
              </div>
            )}

            <section className="space-y-2">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Flagged content</h3>
              <p
                className={`break-words rounded-md border bg-muted/30 p-3 text-foreground ${
                  isArabicScript(c.text) ? "urdu-text" : ""
                }`}
              >
                {c.text}
              </p>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Author</dt>
                  <dd className="break-words">{src?.author || c.username || "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Where</dt>
                  <dd className="break-words">
                    {src?.page ? `${src.page} (Facebook page)` : c.platform}
                    {c.district && c.district !== "Unknown" ? ` · ${c.district}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Posted</dt>
                  <dd>{src?.posted_at ? format(new Date(src.posted_at), "dd MMM yyyy, HH:mm") : "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Model</dt>
                  <dd className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={c.category === "hate" ? "destructive" : "secondary"} className="uppercase">
                      {c.category}
                    </Badge>
                    <span className="font-mono text-xs text-muted-foreground">{c.confidence?.toFixed(1)}%</span>
                    {!!c.campaign_flag && (
                      <Badge variant="outline" className="gap-1 border-destructive/40 text-destructive">
                        <Users className="h-3 w-3" /> Campaign
                      </Badge>
                    )}
                  </dd>
                </div>
              </dl>
              {src?.url && (
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  View original {src.kind} <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {src?.parent_text && (
                <details className="rounded-md border bg-card/40 p-2 text-xs">
                  <summary className="cursor-pointer text-muted-foreground">Post this comment replied to</summary>
                  <p className={`mt-2 break-words ${isArabicScript(src.parent_text) ? "urdu-text" : ""}`}>
                    {src.parent_text}
                  </p>
                </details>
              )}
            </section>

            <Separator />

            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-medium">Legal basis</h3>
              </div>
              <p className="text-xs text-muted-foreground">
                Suggestions are a drafting aid. Tick only the provisions the content actually meets.
              </p>
              <ul className="space-y-2">
                {[...dossier.suggestions, ...extras].map((s) => {
                  const p = byId.get(s.id);
                  const checked = selected.has(s.id);
                  return (
                    <li key={s.id}>
                      <label
                        htmlFor={`prov-${s.id}`}
                        className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm transition-colors ${
                          checked ? "border-primary/50 bg-primary/5" : "bg-card/40 hover:border-primary/30"
                        } ${!isReview ? "pointer-events-none opacity-70" : ""}`}
                      >
                        <Checkbox
                          id={`prov-${s.id}`}
                          checked={checked}
                          disabled={!isReview}
                          onCheckedChange={(v) => toggle(s.id, v === true)}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-medium">
                              {s.law?.replace(/, \d{4}$/, "")} s.{s.section}
                            </span>
                            <span className="text-muted-foreground">{s.title}</span>
                          </div>
                          {p?.summary && <p className="text-xs text-muted-foreground">{p.summary}</p>}
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {s.basis && (
                              <Badge variant="outline" className="text-[10px] font-normal">
                                {s.basis === "keywords"
                                  ? `${BASIS_TEXT.keywords}: ${s.matched_keywords.slice(0, 3).join(", ")}`
                                  : BASIS_TEXT[s.basis]}
                              </Badge>
                            )}
                            {!s.basis && (
                              <Badge variant="outline" className="text-[10px] font-normal">Added by reviewer</Badge>
                            )}
                            {s.requires_sanction && (
                              <Badge variant="outline" className="border-sky-400/40 text-[10px] font-normal text-sky-400">
                                Needs sanction · CrPC s.196
                              </Badge>
                            )}
                            {s.department && (
                              <Badge variant="outline" className="text-[10px] font-normal">
                                → {deptName(s.department)}
                              </Badge>
                            )}
                          </div>
                          {s.notes && <p className="text-[11px] italic text-muted-foreground">{s.notes}</p>}
                        </div>
                      </label>
                    </li>
                  );
                })}
              </ul>
              {isReview && extraOptions.length > 0 && (
                <div className="flex items-center gap-2">
                  <Label htmlFor="add-provision" className="shrink-0 text-xs text-muted-foreground">
                    Add a provision
                  </Label>
                  <select
                    id="add-provision"
                    value=""
                    onChange={(e) => e.target.value && toggle(e.target.value, true)}
                    className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value="">Choose…</option>
                    {extraOptions
                      .filter((p) => !selected.has(p.id))
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.law.replace(/, \d{4}$/, "")} s.{p.section} — {p.title}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </section>

            {dossier.rights.length > 0 && (
              <section className="space-y-2">
                <div className="flex items-center gap-2">
                  <Landmark className="h-4 w-4 text-muted-foreground" />
                  <h3 className="text-sm font-medium">Rights to weigh</h3>
                </div>
                {dossier.rights.map((r) => (
                  <div key={r.id} className="rounded-md border border-dashed bg-card/30 p-3 text-xs">
                    <p className="font-medium text-foreground">
                      {r.section} — {r.title}
                    </p>
                    {r.notes && <p className="mt-1 text-muted-foreground">{r.notes}</p>}
                  </div>
                ))}
              </section>
            )}

            {isReview && chosen.length > 0 && (
              <section className="rounded-md border border-sky-400/30 bg-sky-400/5 p-3 text-sm">
                <p className="mb-2 font-medium">If confirmed and sanctioned, this case goes to:</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline">Home Department (sanction)</Badge>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  {routing.map((d) => (
                    <Badge key={d} variant="outline" className="border-violet-400/40 text-violet-400">
                      {deptName(d)}
                    </Badge>
                  ))}
                </div>
                {needsSanction.length > 0 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    PPC {needsSanction.map((p) => p.section).join(", ")} cannot be prosecuted without the
                    Government&apos;s authorisation (CrPC s.196). The sanctioning officer&apos;s approval provides it.
                  </p>
                )}
              </section>
            )}

            {isReview ? (
              <section className="space-y-3 border-t pt-5">
                <div className="grid gap-1.5">
                  <Label htmlFor="reviewer" className="text-xs text-muted-foreground">
                    Reviewer name
                  </Label>
                  <Input
                    id="reviewer"
                    placeholder="Full name"
                    value={reviewer}
                    onChange={(e) => setReviewer(e.target.value)}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="findings" className="text-xs text-muted-foreground">
                    Findings — why the content does, or does not, meet the provisions
                  </Label>
                  <Textarea
                    id="findings"
                    placeholder="e.g. The comment uses sectarian slurs against a named group and calls for…"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    className="resize-none"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {notes.trim().length}/{MIN_FINDINGS} characters to confirm · {MIN_REASON} to dismiss
                  </p>
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button
                    onClick={() => submit("confirm")}
                    disabled={!!submitting || !nameOk || selected.size === 0 || notes.trim().length < MIN_FINDINGS}
                  >
                    {submitting === "confirm" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="mr-2 h-4 w-4" /> Confirm &amp; issue report
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => submit("dismiss")}
                    disabled={!!submitting || !nameOk || notes.trim().length < MIN_REASON}
                  >
                    {submitting === "dismiss" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <XCircle className="mr-2 h-4 w-4" /> Dismiss — no violation
                      </>
                    )}
                  </Button>
                </div>
                {selected.size === 0 && (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <AlertTriangle className="h-3.5 w-3.5" /> Tick at least one provision to confirm.
                  </p>
                )}
              </section>
            ) : (
              <section className="space-y-2 border-t pt-5 text-sm">
                {c.decided_by && (
                  <p className="text-muted-foreground">
                    Reviewed by <span className="text-foreground">{c.decided_by}</span>
                    {c.decided_at && <> on {format(new Date(c.decided_at), "dd MMM yyyy")}</>}
                  </p>
                )}
                {c.outcome && <p className="break-words">{c.outcome}</p>}
                <Button asChild variant="outline" size="sm">
                  <Link href={`/cases/${c.id}`}>
                    <FileText className="mr-2 h-4 w-4" /> Open case file
                  </Link>
                </Button>
              </section>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
