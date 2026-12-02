"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { CheckCircle2, Download, XCircle, FolderCheck, FileDown, Loader2 } from "lucide-react";
import { DashboardCard } from "@/components/dashboard-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StageBadge } from "@/components/cases/case-stage";
import { useToast } from "@/hooks/use-toast";
import { downloadCaseReportPdf } from "@/lib/pdf-export";
import { cn } from "@/lib/utils";
import type { CaseListItem, CaseReferral, Department } from "@/lib/api";

const when = (iso: string | null) => (iso ? format(new Date(iso), "d MMM yyyy, HH:mm") : "—");
const sections = (r: CaseReferral) => r.provisions.map((p) => `${p.law.split(",")[0]} s.${p.section}`).join("; ");

function csvCell(v: string | number | null | undefined) {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadCsv(filename: string, head: string[], rows: (string | number | null | undefined)[][]) {
  // BOM so Excel opens Urdu text as UTF-8 rather than mojibake.
  const body = [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["﻿" + body], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/**
 * The register of what the departments actually did with sanctioned cases.
 * Each department's response counts on its own, so an arrest recorded by one
 * department appears here at once even while another is still working the case.
 * Click a row to open the full case report; the PDF button downloads it.
 */
export function CompletedActions({
  referrals,
  cases,
  departments,
  loading,
}: {
  referrals: CaseReferral[];
  cases: CaseListItem[];
  departments: Department[];
  loading: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<number | null>(null);

  const deptName = (id: string) => departments.find((d) => d.id === id)?.name ?? id;
  const refLabel = (id: string) => departments.find((d) => d.id === id)?.action_label ?? "Reference";

  const { taken, declined, closed, progress } = useMemo(() => {
    const progress = new Map<number, { done: number; total: number }>();
    for (const r of referrals) {
      const p = progress.get(r.case_file_id) ?? { done: 0, total: 0 };
      p.total += 1;
      if (r.status === "action_taken" || r.status === "declined") p.done += 1;
      progress.set(r.case_file_id, p);
    }
    const byDate = (a: CaseReferral, b: CaseReferral) => (b.updated_at ?? "").localeCompare(a.updated_at ?? "");
    return {
      taken: referrals.filter((r) => r.status === "action_taken").sort(byDate),
      declined: referrals.filter((r) => r.status === "declined").sort(byDate),
      closed: cases.filter((c) => c.stage === "closed" || c.stage === "rejected"),
      progress,
    };
  }, [referrals, cases]);

  const exportCsv = () =>
    downloadCsv(
      `sentinel-gb-completed-actions-${format(new Date(), "yyyy-MM-dd")}.csv`,
      ["Report no", "Case", "Department", "Action reference", "Recorded by", "Details", "Sections", "Recorded at", "Case status"],
      taken.map((r) => {
        const p = progress.get(r.case_file_id);
        return [
          r.report_no, r.case_file_id, deptName(r.department), r.reference, r.officer, r.notes, sections(r), r.updated_at,
          r.stage === "closed" ? "Closed" : `${p?.done ?? 0} of ${p?.total ?? 0} departments responded`,
        ];
      })
    );

  const pdf = async (caseId: number) => {
    setBusy(caseId);
    try {
      await downloadCaseReportPdf(caseId);
    } catch (e) {
      toast({ variant: "destructive", title: "PDF not generated", description: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  const caseStatus = (r: CaseReferral) => {
    if (r.stage === "closed") return <StageBadge stage="closed" />;
    const p = progress.get(r.case_file_id);
    return (
      <Badge variant="outline" className="whitespace-nowrap border-violet-400/40 font-mono text-[10px] uppercase text-violet-400">
        {p?.done ?? 0} of {p?.total ?? 0} depts responded
      </Badge>
    );
  };

  const open = (caseId: number) => router.push(`/cases/${caseId}`);
  const rowProps = (caseId: number) => ({
    onClick: () => open(caseId),
    onKeyDown: (e: React.KeyboardEvent) => e.key === "Enter" && open(caseId),
    tabIndex: 0,
    role: "link",
    title: "Open the full case report",
    className: "cursor-pointer align-top hover:bg-muted/30 focus-visible:bg-muted/30 focus-visible:outline-none",
  });

  const pdfButton = (caseId: number) => (
    <Button
      size="sm"
      variant="outline"
      className="h-7 px-2 text-[11px]"
      disabled={busy !== null}
      onClick={(e) => {
        e.stopPropagation();
        pdf(caseId);
      }}
      title="Download the case report as PDF"
    >
      {busy === caseId ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
      <span className="ml-1">PDF</span>
    </Button>
  );

  const report = (reportNo: string | null, caseId: number) => (
    <span className="font-mono text-xs text-primary underline-offset-2 group-hover:underline">{reportNo ?? `Case #${caseId}`}</span>
  );

  const empty = (cols: number, msg: string) => (
    <TableRow>
      <TableCell colSpan={cols} className="h-20 text-center font-mono text-xs text-muted-foreground">
        {msg}
      </TableCell>
    </TableRow>
  );

  const head = (labels: string[]) => (
    <TableHeader className="bg-muted/30">
      <TableRow className="hover:bg-transparent">
        {labels.map((l, i) => (
          <TableHead key={l} className={cn("font-mono text-xs uppercase", i === labels.length - 1 && "text-right")}>
            {l}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );

  return (
    <DashboardCard title="Completed actions" icon={FolderCheck}>
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
        </div>
      ) : (
        <Tabs defaultValue="taken">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <TabsList className="h-auto flex-wrap">
              <TabsTrigger value="taken" className="text-xs">
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-emerald-500" /> Action taken ({taken.length})
              </TabsTrigger>
              <TabsTrigger value="declined" className="text-xs">
                <XCircle className="mr-1.5 h-3.5 w-3.5" /> Declined ({declined.length})
              </TabsTrigger>
              <TabsTrigger value="closed" className="text-xs">
                Closed cases ({closed.length})
              </TabsTrigger>
            </TabsList>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={taken.length === 0} className="font-mono text-xs">
              <Download className="mr-2 h-3.5 w-3.5" /> EXPORT CSV
            </Button>
          </div>
          <p className="mb-2 text-[11px] text-muted-foreground">Click a row to open its full case report.</p>

          <TabsContent value="taken" className="mt-0">
            <div className="overflow-x-auto rounded-md border border-border/40">
              <Table>
                {head(["Report", "Department", "Action", "Under", "Recorded", "Case", "PDF"])}
                <TableBody>
                  {taken.length === 0
                    ? empty(7, "No department has recorded an action yet.")
                    : taken.map((r) => (
                        <TableRow key={r.id} {...rowProps(r.case_file_id)} className={cn(rowProps(0).className, "group")}>
                          <TableCell>
                            {report(r.report_no, r.case_file_id)}
                            <p className="mt-1 max-w-[220px] truncate text-[11px] text-muted-foreground" title={r.text}>
                              {r.username ? `@${r.username} · ` : ""}
                              {r.text}
                            </p>
                          </TableCell>
                          <TableCell className="text-xs">{deptName(r.department)}</TableCell>
                          <TableCell className="text-xs">
                            <p>
                              <span className="text-muted-foreground">{refLabel(r.department)}:</span>{" "}
                              <span className="font-mono">{r.reference ?? "—"}</span>
                            </p>
                            {r.notes && <p className="mt-0.5 max-w-[240px] text-muted-foreground">{r.notes}</p>}
                          </TableCell>
                          <TableCell className="max-w-[200px] text-[11px] text-muted-foreground">{sections(r)}</TableCell>
                          <TableCell className="whitespace-nowrap text-xs">
                            <p>{r.officer ?? "—"}</p>
                            <p className="font-mono text-[11px] text-muted-foreground">{when(r.updated_at)}</p>
                          </TableCell>
                          <TableCell>{caseStatus(r)}</TableCell>
                          <TableCell className="text-right">{pdfButton(r.case_file_id)}</TableCell>
                        </TableRow>
                      ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="declined" className="mt-0">
            <div className="overflow-x-auto rounded-md border border-border/40">
              <Table>
                {head(["Report", "Department", "Reason", "Recorded", "Case", "PDF"])}
                <TableBody>
                  {declined.length === 0
                    ? empty(6, "No department has declined a referral.")
                    : declined.map((r) => (
                        <TableRow key={r.id} {...rowProps(r.case_file_id)} className={cn(rowProps(0).className, "group")}>
                          <TableCell>{report(r.report_no, r.case_file_id)}</TableCell>
                          <TableCell className="text-xs">{deptName(r.department)}</TableCell>
                          <TableCell className="max-w-[320px] text-xs text-muted-foreground">{r.notes ?? "—"}</TableCell>
                          <TableCell className="whitespace-nowrap text-xs">
                            <p>{r.officer ?? "—"}</p>
                            <p className="font-mono text-[11px] text-muted-foreground">{when(r.updated_at)}</p>
                          </TableCell>
                          <TableCell>{caseStatus(r)}</TableCell>
                          <TableCell className="text-right">{pdfButton(r.case_file_id)}</TableCell>
                        </TableRow>
                      ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="closed" className="mt-0">
            <div className="overflow-x-auto rounded-md border border-border/40">
              <Table>
                {head(["Report", "Outcome", "Closed", "Status", "PDF"])}
                <TableBody>
                  {closed.length === 0
                    ? empty(5, "No case has closed yet. A case closes once every department it was referred to has responded.")
                    : closed.map((c) => (
                        <TableRow key={c.id} {...rowProps(c.id)} className={cn(rowProps(0).className, "group")}>
                          <TableCell>{report(c.report_no, c.id)}</TableCell>
                          <TableCell className="max-w-[480px] text-xs text-muted-foreground">{c.outcome ?? "—"}</TableCell>
                          <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">{when(c.updated_at)}</TableCell>
                          <TableCell>
                            <StageBadge stage={c.stage} />
                          </TableCell>
                          <TableCell className="text-right">{pdfButton(c.id)}</TableCell>
                        </TableRow>
                      ))}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </DashboardCard>
  );
}
