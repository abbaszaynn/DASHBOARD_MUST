import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import type { CaseDossier, Department } from "@/lib/api";
import { cn, isArabicScript } from "@/lib/utils";
import { StageBadge, WorkflowSteps } from "@/components/cases/case-stage";
import { CaseTimeline } from "@/components/cases/case-timeline";

export const fmtDate = (d?: string | null) => (d ? format(new Date(d), "dd MMM yyyy, HH:mm") : "—");

const REFERRAL_STATUS: Record<string, string> = {
  pending: "Awaiting the department",
  acknowledged: "Acknowledged",
  action_taken: "Action taken",
  declined: "Declined",
};

export function DocSection({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid space-y-3 border-t border-border pt-5">
      <h2 className="flex items-baseline gap-3 text-base font-semibold">
        <span className="font-mono text-xs text-muted-foreground">{String(n).padStart(2, "0")}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function DocField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm">{children}</dd>
    </div>
  );
}

/** Letterhead shared by every document the system issues. */
export function DocLetterhead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          Government of Gilgit-Baltistan · Home &amp; Prison Department
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{title}</h1>
        {children}
      </div>
      <Badge variant="outline" className="border-destructive/50 font-mono text-xs uppercase tracking-widest text-destructive">
        Restricted
      </Badge>
    </div>
  );
}

/**
 * The full case report: evidence, assessment, findings, legal basis, sanction,
 * referrals and the audit trail. Rendered on screen and, unchanged, into the
 * downloadable PDF, so what an officer reads is exactly what gets filed.
 */
export function CaseReportDocument({
  dossier,
  departments,
  className,
}: {
  dossier: CaseDossier;
  departments: Department[];
  className?: string;
}) {
  const c = dossier.case;
  const reports = dossier.reports;
  const report = reports.slice(-1)[0]?.content;
  const deptName = (id: string) => departments.find((d) => d.id === id)?.name ?? id;
  const evidenceText = report?.evidence.text ?? c.text;
  const parentText = report?.evidence.parent_text ?? dossier.source?.parent_text;
  const url = report?.evidence.url ?? dossier.source?.url;
  const kind = report?.evidence.kind ?? dossier.source?.kind;
  let n = 0;

  return (
    <article className={cn("mx-auto max-w-4xl space-y-6 rounded-lg border bg-card p-6 md:p-10", className)}>
      <header className="space-y-4">
        <DocLetterhead title="Case Report" />
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          <DocField label="Report no.">
            <span className="font-mono">{report?.report_no ?? "Not issued"}</span>
          </DocField>
          <DocField label="Case no.">
            <span className="font-mono">#{c.id}</span>
          </DocField>
          <DocField label="Issued">{report ? fmtDate(report.issued_at) : "—"}</DocField>
          <DocField label="Status">
            <StageBadge stage={c.stage} />
          </DocField>
        </dl>
        <WorkflowSteps stage={c.stage} />
        {reports.length > 1 && (
          <p className="text-xs text-muted-foreground">
            Version {reports.length} of this report. Earlier versions are retained unchanged in the record.
          </p>
        )}
      </header>

      {c.outcome && (
        <div
          className={`rounded-md border p-4 ${
            c.stage === "closed" ? "border-emerald-500/40 bg-emerald-500/5" : "border-border bg-muted/30"
          }`}
        >
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Final outcome</p>
          <p className="mt-1 break-words text-sm font-medium">{c.outcome}</p>
        </div>
      )}

      <DocSection n={++n} title="Evidence">
        <p className={`break-words rounded-md border bg-muted/30 p-4 ${isArabicScript(evidenceText) ? "urdu-text" : ""}`}>
          {evidenceText}
        </p>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
          <DocField label="Author">{report?.evidence.author ?? dossier.source?.author ?? c.username ?? "—"}</DocField>
          <DocField label="Collected from">
            {report?.evidence.page ?? dossier.source?.page ?? c.platform ?? "—"}
            {kind ? ` (${kind})` : ""}
          </DocField>
          <DocField label="District">
            {c.district && c.district !== "Unknown" ? `${c.district} (assigned to the page)` : "Not assigned"}
          </DocField>
          <DocField label="Posted">{fmtDate(report?.evidence.posted_at ?? dossier.source?.posted_at)}</DocField>
          <DocField label="Captured">{fmtDate(report?.evidence.captured_at ?? dossier.source?.captured_at)}</DocField>
          <DocField label="Language">{report?.evidence.language ?? c.language ?? "—"}</DocField>
        </dl>
        {url && (
          <p className="break-all text-xs">
            <span className="text-muted-foreground">Source URL: </span>
            <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              {url}
            </a>
          </p>
        )}
        {parentText && (
          <div className="rounded-md border border-dashed p-3 text-xs">
            <p className="mb-1 text-muted-foreground">In reply to the post:</p>
            <p className={`break-words ${isArabicScript(parentText) ? "urdu-text" : ""}`}>{parentText}</p>
          </div>
        )}
        {report && (
          <p className="break-all font-mono text-[11px] text-muted-foreground">Evidence SHA-256: {report.evidence_hash}</p>
        )}
      </DocSection>

      <DocSection n={++n} title="Automated assessment">
        <p className="text-sm">
          Classified <span className="font-medium uppercase">{c.category}</span> at{" "}
          <span className="font-mono">{c.confidence?.toFixed(1)}%</span> confidence.
        </p>
        <p className="text-xs text-muted-foreground">
          {report?.assessment.note ?? "Automated classification. It prompted this review but is not evidence of an offence."}
        </p>
      </DocSection>

      {!report ? (
        <DocSection n={++n} title="Review">
          <p className="text-sm text-muted-foreground">
            {c.stage === "dismissed"
              ? `Dismissed by ${c.decided_by ?? "the reviewer"}. No report was issued.`
              : "No report has been issued yet. The case is waiting for a reviewer in the Review Queue."}
          </p>
        </DocSection>
      ) : (
        <>
          <DocSection n={++n} title="Reviewer's findings">
            <p className="text-xs text-muted-foreground">
              {report.finding.reviewer} · {fmtDate(reports.slice(-1)[0]?.created_at)}
            </p>
            <p className="break-words text-sm">{report.finding.text}</p>
          </DocSection>

          <DocSection n={++n} title="Legal basis">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="py-2 pr-3 font-normal">Provision</th>
                  <th className="py-2 pr-3 font-normal">Offence</th>
                  <th className="py-2 pr-3 font-normal">Sanction</th>
                  <th className="py-2 font-normal">Department</th>
                </tr>
              </thead>
              <tbody>
                {report.provisions.map((p) => (
                  <tr key={p.id} className="border-b border-border/50 align-top">
                    <td className="py-2 pr-3 font-medium">
                      {p.law} s.{p.section}
                    </td>
                    <td className="py-2 pr-3">
                      {p.title}
                      {p.penalty && <span className="block text-xs text-muted-foreground">{p.penalty}</span>}
                    </td>
                    <td className="py-2 pr-3 text-xs">{p.requires_sanction ? "Required (CrPC s.196)" : "Not required"}</td>
                    <td className="py-2 text-xs">{deptName(p.department)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {report.rights_weighed.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium">Rights weighed</p>
                {report.rights_weighed.map((r) => (
                  <p key={r.id} className="text-xs text-muted-foreground">
                    <span className="text-foreground">
                      {r.law}, {r.section}
                    </span>{" "}
                    — {r.title}. {r.notes}
                  </p>
                ))}
              </div>
            )}
          </DocSection>

          <DocSection n={++n} title="Sanction">
            {report.sanction.required_under_crpc_196 && (
              <p className="text-xs text-muted-foreground">
                {report.sanction.provisions.join(", ")}: under CrPC s.196, no court may take cognizance except on a
                complaint made by order of, or under authority from, the Government.
              </p>
            )}
            {dossier.sanctions.length === 0 ? (
              <p className="text-sm text-muted-foreground">Awaiting the sanctioning officer, {report.addressed_to}.</p>
            ) : (
              <ul className="space-y-2">
                {dossier.sanctions.map((s) => (
                  <li key={s.id} className="rounded-md border p-3 text-sm">
                    <p className="font-medium">
                      {s.decision === "approve" ? "Sanctioned" : s.decision === "reject" ? "Refused" : "Returned to reviewer"}
                      <span className="font-normal text-muted-foreground"> · {fmtDate(s.created_at)}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {s.officer}
                      {s.designation ? `, ${s.designation}` : ""}
                    </p>
                    {s.notes && <p className="mt-1 break-words text-sm">{s.notes}</p>}
                  </li>
                ))}
              </ul>
            )}
          </DocSection>

          <DocSection n={++n} title="Referral and action taken">
            {dossier.referrals.length === 0 ? (
              <div className="space-y-1.5">
                <p className="text-sm text-muted-foreground">Not yet referred. On sanction it will go to:</p>
                {report.recommended_referrals.map((r) => (
                  <p key={r.department} className="text-xs">
                    <span className="font-medium">{r.department_name}</span>
                    <span className="text-muted-foreground"> — {r.action}</span>
                  </p>
                ))}
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="py-2 pr-3 font-normal">Department</th>
                    <th className="py-2 pr-3 font-normal">Provisions</th>
                    <th className="py-2 pr-3 font-normal">Status</th>
                    <th className="py-2 font-normal">Reference / officer</th>
                  </tr>
                </thead>
                <tbody>
                  {dossier.referrals.map((r) => (
                    <tr key={r.id} className="border-b border-border/50 align-top">
                      <td className="py-2 pr-3 font-medium">{deptName(r.department)}</td>
                      <td className="py-2 pr-3 text-xs">
                        {r.provisions.map((p) => `${p.law.replace(/, \d{4}$/, "")} s.${p.section}`).join("; ")}
                      </td>
                      <td className="py-2 pr-3 text-xs">
                        {REFERRAL_STATUS[r.status]}
                        {r.updated_at && <span className="block text-muted-foreground">{fmtDate(r.updated_at)}</span>}
                      </td>
                      <td className="py-2 text-xs">
                        {r.reference && <span className="block font-mono">{r.reference}</span>}
                        {r.officer && <span className="block text-muted-foreground">{r.officer}</span>}
                        {r.notes && <span className="block text-muted-foreground">{r.notes}</span>}
                        {!r.reference && !r.officer && "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </DocSection>

          {report.jurisdiction_note && (
            <DocSection n={++n} title="Jurisdiction">
              <p className="text-xs text-muted-foreground">
                {report.jurisdiction_note} {report.jurisdiction_action}
              </p>
            </DocSection>
          )}
        </>
      )}

      <DocSection n={++n} title="Audit trail">
        <CaseTimeline events={dossier.events} />
      </DocSection>

      <footer className="border-t pt-4 text-[11px] text-muted-foreground">
        Generated by Sentinel GB on {fmtDate(new Date().toISOString())}. The automated assessment is advisory; every
        decision above was made and recorded by the named officer. Evidence is as captured at the time stated; the
        SHA-256 value lets any later copy be checked against it.
      </footer>
    </article>
  );
}
