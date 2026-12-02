"use client";

import { useEffect, useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import { DateRange } from "react-day-picker";
import { CalendarIcon, Download, FileText, ShieldCheck, FileOutput, Eye, Loader2, FileDown } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardCard } from "@/components/dashboard-card";
import { PageHeader } from "@/components/page-header";
import TimeAgo from "@/components/time-ago";
import { CompletedActions, downloadCsv } from "@/components/cases/completed-actions";
import {
  CategoryFilter,
  PeriodData,
  PeriodFilters,
  PeriodReportDocument,
  filterPeriod,
  periodLabel,
  periodRef,
} from "@/components/reports/period-report-document";
import { useToast } from "@/hooks/use-toast";
import { api, Department } from "@/lib/api";
import { downloadPdf } from "@/lib/pdf-export";
import { cn, isArabicScript } from "@/lib/utils";

export default function ReportsPage() {
  const { toast } = useToast();
  const [date, setDate] = useState<DateRange | undefined>({ from: addDays(new Date(), -30), to: new Date() });
  const [region, setRegion] = useState("all");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [data, setData] = useState<PeriodData>({ flagged: [], cases: [], referrals: [] });
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    Promise.all([api.getFlagged(), api.getCases(), api.getReferrals(), api.getLegalReference()]).then(([f, c, r, l]) => {
      setData({ flagged: f.error ? [] : f.data, cases: c.error ? [] : c.data, referrals: r.error ? [] : r.data });
      if (!l.error) setDepartments(l.departments);
      setLoading(false);
    });
  }, []);

  const filters: PeriodFilters = useMemo(
    () => ({ from: date?.from ?? addDays(new Date(), -30), to: date?.to ?? date?.from ?? new Date(), category, region }),
    [date, category, region]
  );
  const inPeriod = useMemo(() => filterPeriod(data, filters), [data, filters]);

  // Regions come from the record itself, so the list only offers districts
  // that actually have cases rather than a hard-coded guess.
  const districts = useMemo(
    () => [...new Set(data.cases.map((c) => c.district).filter((d): d is string => !!d && d !== "Unknown"))].sort(),
    [data.cases]
  );

  const exportPdf = async () => {
    setExporting(true);
    try {
      await downloadPdf(
        <PeriodReportDocument data={data} filters={filters} departments={departments} />,
        `Sentinel-GB-Report_${format(filters.from, "yyyy-MM-dd")}_to_${format(filters.to, "yyyy-MM-dd")}.pdf`,
        `Monitoring Report ${periodRef(filters)}`
      );
    } catch (e) {
      toast({ variant: "destructive", title: "PDF not generated", description: e instanceof Error ? e.message : String(e) });
    } finally {
      setExporting(false);
    }
  };

  const exportCsv = () =>
    downloadCsv(
      `Sentinel-GB-Case-Register_${format(filters.from, "yyyy-MM-dd")}_to_${format(filters.to, "yyyy-MM-dd")}.csv`,
      ["Case", "Report no", "Opened", "Category", "Confidence %", "Author", "Platform", "District", "Content", "Status", "Reviewer", "Outcome"],
      inPeriod.cases.map((c) => [
        c.id, c.report_no, c.created_at, c.category, c.confidence.toFixed(1), c.username, c.platform, c.district, c.text,
        c.stage, c.reviewer, c.outcome,
      ])
    );

  const pdfButton = (
    <Button onClick={exportPdf} disabled={loading || exporting} className="bg-primary text-primary-foreground hover:bg-primary/90">
      {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
      <span className="font-mono text-xs">{exporting ? "PREPARING…" : "DOWNLOAD PDF"}</span>
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governance"
        icon={FileText}
        title="Reports & Audits"
        description="Exportable record of what was flagged, what was decided and what each department did — the paper trail behind any action the Department takes."
      />

      <div className="space-y-6">
        <DashboardCard title="Report Generator" icon={FileOutput}>
          <div className="flex flex-wrap items-end gap-4 p-2">
            <div className="grid gap-2">
              <Label className="font-mono text-[10px] uppercase text-muted-foreground">Period</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    id="date"
                    variant="outline"
                    className={cn(
                      "w-[260px] justify-start border-border/50 bg-background/50 text-left font-mono text-xs font-normal",
                      !date && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date?.from ? periodLabel(filters) : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar initialFocus mode="range" defaultMonth={date?.from} selected={date} onSelect={setDate} numberOfMonths={2} />
                </PopoverContent>
              </Popover>
            </div>
            <div className="grid gap-2">
              <Label className="font-mono text-[10px] uppercase text-muted-foreground">Region</Label>
              <Select value={region} onValueChange={setRegion}>
                <SelectTrigger className="w-[180px] border-border/50 bg-background/50 font-mono text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All districts</SelectItem>
                  {districts.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label className="font-mono text-[10px] uppercase text-muted-foreground">Content type</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as CategoryFilter)}>
                <SelectTrigger className="w-[180px] border-border/50 bg-background/50 font-mono text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Hate and offensive</SelectItem>
                  <SelectItem value="hate">Hate only</SelectItem>
                  <SelectItem value="offensive">Offensive only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setPreview(true)} disabled={loading} className="border-border/50">
                <Eye className="mr-2 h-4 w-4" />
                <span className="font-mono text-xs">PREVIEW</span>
              </Button>
              {pdfButton}
              <Button variant="outline" onClick={exportCsv} disabled={loading} className="border-border/50" title="Case register as a spreadsheet">
                <Download className="mr-2 h-4 w-4" />
                <span className="font-mono text-xs">EXPORT CSV</span>
              </Button>
            </div>
          </div>
          {!loading && (
            <p className="px-2 pt-2 text-xs text-muted-foreground">
              In this period: <span className="text-foreground">{inPeriod.flagged.length}</span> items flagged ·{" "}
              <span className="text-foreground">{inPeriod.cases.length}</span> cases opened or acted on ·{" "}
              <span className="text-foreground">{inPeriod.referrals.filter((r) => r.status === "action_taken").length}</span>{" "}
              department actions taken. The PDF contains a summary, every department action, the case register and the
              flagged content.
            </p>
          )}
        </DashboardCard>

        <CompletedActions referrals={data.referrals} cases={data.cases} departments={departments} loading={loading} />

        <DashboardCard title={`Flagged Content History${loading ? "" : ` (${inPeriod.flagged.length})`}`} icon={ShieldCheck} noPadding>
          <div className="overflow-x-auto rounded-md border border-border/40">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow className="border-border/40 hover:bg-transparent">
                  <TableHead className="font-mono text-xs uppercase tracking-wider">Author</TableHead>
                  <TableHead className="font-mono text-xs uppercase tracking-wider">Category</TableHead>
                  <TableHead className="font-mono text-xs uppercase tracking-wider">Confidence</TableHead>
                  <TableHead className="font-mono text-xs uppercase tracking-wider">Content</TableHead>
                  <TableHead className="text-right font-mono text-xs uppercase tracking-wider">Flagged</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i} className="border-border/40">
                      <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-10" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                      <TableCell><Skeleton className="ml-auto h-4 w-24" /></TableCell>
                    </TableRow>
                  ))
                ) : inPeriod.flagged.length > 0 ? (
                  inPeriod.flagged.map((log) => (
                    <TableRow key={log.id} className="border-border/40 align-top transition-colors hover:bg-muted/20">
                      <TableCell className="whitespace-nowrap">
                        <p className="text-xs font-medium">{log.username ?? `Item #${log.id}`}</p>
                        {log.platform && <p className="text-[11px] text-muted-foreground">{log.platform}</p>}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`border-0 font-mono text-[10px] uppercase tracking-wider ${
                            log.category === "hate"
                              ? "bg-destructive/10 text-destructive"
                              : log.category === "offensive"
                                ? "bg-amber-500/10 text-amber-500"
                                : "bg-secondary text-secondary-foreground"
                          }`}
                        >
                          {log.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        <span className={log.confidence > 80 ? "font-bold text-destructive" : "text-muted-foreground"}>
                          {log.confidence.toFixed(1)}%
                        </span>
                      </TableCell>
                      <TableCell className="max-w-[520px] text-xs" title={log.text}>
                        <span className={cn("line-clamp-2 break-words", isArabicScript(log.text) ? "urdu-inline" : "font-mono text-muted-foreground")}>
                          {log.text}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-mono text-xs text-muted-foreground">
                        <TimeAgo date={log.timestamp} />
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center font-mono text-xs text-muted-foreground">
                      No flagged content in the selected period.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </DashboardCard>
      </div>

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto p-0">
          <DialogHeader className="sticky top-0 z-10 flex flex-row flex-wrap items-center justify-between gap-3 border-b bg-background/95 px-6 py-4 backdrop-blur">
            <div className="space-y-1 text-left">
              <DialogTitle>Monitoring report — {periodLabel(filters)}</DialogTitle>
              <DialogDescription>Exactly what the PDF will contain.</DialogDescription>
            </div>
            <div className="mr-8">{pdfButton}</div>
          </DialogHeader>
          <div className="p-4 md:p-6">
            <PeriodReportDocument data={data} filters={filters} departments={departments} className="border-0 p-0 md:p-0" />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
