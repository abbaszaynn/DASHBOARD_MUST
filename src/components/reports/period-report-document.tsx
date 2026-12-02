import { endOfDay, format, startOfDay } from "date-fns";
import type { CaseListItem, CaseReferral, Department, FlaggedItem } from "@/lib/api";
import { cn, isArabicScript } from "@/lib/utils";
import { STAGE_META } from "@/components/cases/case-stage";
import { DocField, DocLetterhead, DocSection, fmtDate } from "@/components/cases/case-report-document";

export type CategoryFilter = "all" | "hate" | "offensive";

export interface PeriodFilters {
  from: Date;
  to: Date;
  category: CategoryFilter;
  region: string; // "all" or a district name
}

export interface PeriodData {
  flagged: FlaggedItem[];
  cases: CaseListItem[];
  referrals: CaseReferral[];
}

const inRange = (iso: string | null | undefined, f: PeriodFilters) => {
  if (!iso) return false;
  const t = new Date(iso.replace(" ", "T")).getTime();
  return t >= startOfDay(f.from).getTime() && t <= endOfDay(f.to).getTime();
};
const catOk = (c: string, f: PeriodFilters) => f.category === "all" || c === f.category;
const regionOk = (d: string | null, f: PeriodFilters) => f.region === "all" || d === f.region;

/** The slice of the record a periodic report covers. */
export function filterPeriod(data: PeriodData, f: PeriodFilters): PeriodData {
  return {
    // Flagged items carry no district, so the region filter cannot apply to them.
    flagged: data.flagged.filter((x) => inRange(x.timestamp, f) && catOk(x.category, f)),
    // A case belongs to the period if it was opened or acted on within it, so a
    // case flagged last month but sanctioned this month is still reported.
    cases: data.cases.filter(
      (c) => (inRange(c.created_at, f) || inRange(c.updated_at, f)) && catOk(c.category, f) && regionOk(c.district, f)
    ),
    referrals: data.referrals.filter(
      (r) => inRange(r.updated_at ?? r.created_at, f) && catOk(r.category, f) && regionOk(r.district, f)
    ),
  };
}

export const periodLabel = (f: PeriodFilters) => `${format(f.from, "d MMM yyyy")} – ${format(f.to, "d MMM yyyy")}`;
export const periodRef = (f: PeriodFilters) => `SGB-MR-${format(f.from, "yyyyMMdd")}-${format(f.to, "yyyyMMdd")}`;

const sections = (r: CaseReferral) => r.provisions.map((p) => `${p.law.replace(/, \d{4}$/, "")} s.${p.section}`).join("; ");

function Stat({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="rounded-md border p-3" data-pdf-keep>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

const TH = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <th className={cn("py-2 pr-3 text-left text-[11px] font-normal uppercase tracking-wider text-muted-foreground", className)}>
    {children}
  </th>
);

/**
 * The periodic report for the Department: what was flagged, what was decided,
 * and what each department did, for one period. Shown in the preview and
 * rendered unchanged into the downloadable PDF.
 */
export function PeriodReportDocument({
  data,
  filters,
  departments,
  className,
}: {
  data: PeriodData;
  filters: PeriodFilters;
  departments: Department[];
  className?: string;
}) {
  const deptName = (id: string) => departments.find((d) => d.id === id)?.name ?? id;
  const { flagged, cases, referrals } = filterPeriod(data, filters);
  const taken = referrals.filter((r) => r.status === "action_taken");
  const declined = referrals.filter((r) => r.status === "declined");
  const count = (s: string[]) => cases.filter((c) => s.includes(c.stage)).length;
  const hate = flagged.filter((x) => x.category === "hate").length;
  let n = 0;

  return (
    <article className={cn("mx-auto max-w-5xl space-y-6 rounded-lg border bg-card p-6 md:p-10", className)}>
      <header className="space-y-4">
        <DocLetterhead title="Online Hate Speech Monitoring Report">
          <p className="mt-1 text-sm text-muted-foreground">Sentinel GB — periodic report to the Home Secretary</p>
        </DocLetterhead>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          <DocField label="Reference">
            <span className="font-mono">{periodRef(filters)}</span>
          </DocField>
          <DocField label="Period">{periodLabel(filters)}</DocField>
          <DocField label="Region">{filters.region === "all" ? "All districts" : filters.region}</DocField>
          <DocField label="Content">
            {filters.category === "all" ? "Hate and offensive" : filters.category === "hate" ? "Hate only" : "Offensive only"}
          </DocField>
        </dl>
      </header>

      <DocSection n={++n} title="Summary">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="Content flagged" value={flagged.length} sub={`${hate} hate · ${flagged.length - hate} offensive`} />
          <Stat label="Cases handled" value={cases.length} sub={`opened or acted on · ${count(["review"])} awaiting review`} />
          <Stat
            label="Confirmed by reviewer"
            value={cases.filter((c) => c.report_no).length}
            sub={`${count(["dismissed"])} dismissed as no violation`}
          />
          <Stat
            label="Sanctioned & referred"
            value={count(["referred", "closed"])}
            sub={`${count(["sanction"])} awaiting sanction · ${count(["rejected"])} refused`}
          />
          <Stat label="Department actions taken" value={taken.length} sub={`${declined.length} declined`} />
          <Stat label="Cases closed" value={count(["closed"])} sub="every department has responded" />
        </div>
        {filters.region !== "all" && (
          <p className="text-[11px] text-muted-foreground">
            Flagged-content figures cover all districts: individual flagged items are not yet tagged with a district.
          </p>
        )}
      </DocSection>

      <DocSection n={++n} title="Department actions taken">
        {taken.length === 0 ? (
          <p className="text-sm text-muted-foreground">No department recorded an action in this period.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <TH>Report</TH>
                <TH>Department</TH>
                <TH>Action</TH>
                <TH>Under</TH>
                <TH className="pr-0">Recorded</TH>
              </tr>
            </thead>
            <tbody>
              {taken.map((r) => (
                <tr key={r.id} className="border-b border-border/50 align-top">
                  <td className="py-2 pr-3">
                    <span className="font-mono text-xs">{r.report_no ?? `Case #${r.case_file_id}`}</span>
                    {r.username && <span className="block text-[11px] text-muted-foreground">@{r.username}</span>}
                  </td>
                  <td className="py-2 pr-3 text-xs">{deptName(r.department)}</td>
                  <td className="py-2 pr-3 text-xs">
                    {r.reference && <span className="block font-mono">{r.reference}</span>}
                    {r.notes && <span className="block text-muted-foreground">{r.notes}</span>}
                  </td>
                  <td className="py-2 pr-3 text-[11px] text-muted-foreground">{sections(r)}</td>
                  <td className="whitespace-nowrap py-2 text-xs">
                    {r.officer ?? "—"}
                    <span className="block font-mono text-[11px] text-muted-foreground">{fmtDate(r.updated_at)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DocSection>

      {declined.length > 0 && (
        <DocSection n={++n} title="Referrals declined">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <TH>Report</TH>
                <TH>Department</TH>
                <TH>Reason given</TH>
                <TH className="pr-0">Recorded</TH>
              </tr>
            </thead>
            <tbody>
              {declined.map((r) => (
                <tr key={r.id} className="border-b border-border/50 align-top">
                  <td className="py-2 pr-3 font-mono text-xs">{r.report_no ?? `Case #${r.case_file_id}`}</td>
                  <td className="py-2 pr-3 text-xs">{deptName(r.department)}</td>
                  <td className="py-2 pr-3 text-xs text-muted-foreground">{r.notes ?? "—"}</td>
                  <td className="whitespace-nowrap py-2 text-xs">
                    {r.officer ?? "—"}
                    <span className="block font-mono text-[11px] text-muted-foreground">{fmtDate(r.updated_at)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DocSection>
      )}

      <DocSection n={++n} title="Case register">
        {cases.length === 0 ? (
          <p className="text-sm text-muted-foreground">No case was opened in this period.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <TH>Case</TH>
                <TH>Content</TH>
                <TH>Status</TH>
                <TH className="w-[28%] pr-0">Decision / outcome</TH>
              </tr>
            </thead>
            <tbody>
              {cases.map((c) => (
                <tr key={c.id} className="border-b border-border/50 align-top">
                  <td className="whitespace-nowrap py-2 pr-3">
                    <span className="block font-mono text-xs">{c.report_no ?? `#${c.id}`}</span>
                    <span className="block text-[11px] uppercase text-muted-foreground">
                      {c.category} · {c.confidence.toFixed(0)}%
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-xs">
                    <span className={cn("line-clamp-2 break-words", isArabicScript(c.text) && "urdu-inline")}>{c.text}</span>
                    {c.username && (
                      <span className="block text-[11px] text-muted-foreground">
                        @{c.username}
                        {c.platform ? ` · ${c.platform}` : ""}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3 text-xs">
                    {STAGE_META[c.stage]?.label ?? c.stage}
                    {c.stage === "referred" && (
                      <span className="block text-[11px] text-muted-foreground">
                        {c.referrals_done} of {c.referrals} depts responded
                      </span>
                    )}
                  </td>
                  <td className="py-2 text-xs text-muted-foreground">
                    {c.outcome ?? (c.reviewer ? `Reviewed by ${c.reviewer}` : "—")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DocSection>

      <DocSection n={++n} title="Flagged content">
        {flagged.length > 0 && (
          <p className="text-[11px] text-muted-foreground">
            Long posts are shortened to three lines here. The full text, source link and evidence hash are in each
            item&apos;s case report.
          </p>
        )}
        {flagged.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing was flagged in this period.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <TH>Date</TH>
                <TH>Author</TH>
                <TH>Class</TH>
                <TH className="pr-0">Content</TH>
              </tr>
            </thead>
            <tbody>
              {flagged.map((x) => (
                <tr key={x.id} className="border-b border-border/50 align-top">
                  <td className="whitespace-nowrap py-2 pr-3 font-mono text-[11px]">{fmtDate(x.timestamp.replace(" ", "T"))}</td>
                  <td className="py-2 pr-3 text-xs">
                    {x.username ?? "—"}
                    {x.platform && <span className="block text-[11px] text-muted-foreground">{x.platform}</span>}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3 text-xs uppercase">
                    <span className={x.category === "hate" ? "text-destructive" : "text-amber-500"}>{x.category}</span>
                    <span className="block font-mono text-[11px] normal-case text-muted-foreground">{x.confidence.toFixed(1)}%</span>
                  </td>
                  <td className="py-2 text-xs">
                    <span className={cn("line-clamp-3 break-words", isArabicScript(x.text) && "urdu-inline text-right")}>
                      {x.text}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DocSection>

      <footer className="border-t pt-4 text-[11px] text-muted-foreground">
        Generated by Sentinel GB on {fmtDate(new Date().toISOString())}. Classifier output is advisory and prompts human
        review; it is not itself evidence of an offence. Each case report (SGB-…) is available individually with its
        evidence hash and full audit trail.
      </footer>
    </article>
  );
}
