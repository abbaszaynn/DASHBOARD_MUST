"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Printer, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { api, CaseDossier, Department } from "@/lib/api";
import { CaseReportDocument } from "@/components/cases/case-report-document";
import { downloadCaseReportPdf } from "@/lib/pdf-export";

export default function CaseFilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const caseId = Number(params.id);
  const [dossier, setDossier] = useState<CaseDossier | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    Promise.all([api.getCaseDossier(caseId), api.getLegalReference()]).then(([d, ref]) => {
      if (d.error) setError(d.message);
      else setDossier(d);
      setDepartments(ref.departments);
    });
  }, [caseId]);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadCaseReportPdf(caseId);
    } catch (e) {
      toast({ variant: "destructive", title: "PDF not generated", description: e instanceof Error ? e.message : String(e) });
    } finally {
      setDownloading(false);
    }
  };

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!dossier) return <Skeleton className="h-[70vh] w-full" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/reports"))}
        >
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" /> Print
          </Button>
          <Button size="sm" onClick={download} disabled={downloading}>
            {downloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            {downloading ? "Preparing PDF…" : "Download PDF"}
          </Button>
        </div>
      </div>

      <CaseReportDocument dossier={dossier} departments={departments} className="print-area" />
    </div>
  );
}
