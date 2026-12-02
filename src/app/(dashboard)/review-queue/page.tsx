"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import { ShieldAlert, Scale, Users, RefreshCw, Download, Loader2, Gavel } from "lucide-react";
import { format } from "date-fns";
import { api, ReviewQueueItem } from "@/lib/api";
import { isArabicScript } from "@/lib/utils";
import ReviewQueueDetailsSheet from "./components/review-queue-details-sheet";
import { StageBadge } from "@/components/cases/case-stage";

const categoryBadgeVariant = (category: string) => {
  switch (category?.toLowerCase()) {
    case "hate":
      return "destructive" as const;
    case "offensive":
      return "secondary" as const;
    default:
      return "outline" as const;
  }
};

const priorityBadgeClass = (priority: string) => {
  switch (priority) {
    case "high":
      return "bg-destructive/15 text-destructive border-destructive/30";
    case "medium":
      return "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
};

export default function ReviewQueuePage() {
  const [status, setStatus] = useState<"open" | "closed">("open");
  const [items, setItems] = useState<ReviewQueueItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ReviewQueueItem | null>(null);
  const [isSheetOpen, setSheetOpen] = useState(false);

  const fetchQueue = useCallback(async (s: "open" | "closed") => {
    setLoading(true);
    try {
      const result = await api.getReviewQueue(s, { limit: 100 });
      if (!result.error) {
        setItems(result.data);
        setTotal(result.total);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQueue(status);
  }, [status, fetchQueue]);

  const handleRowClick = (item: ReviewQueueItem) => {
    setSelected(item);
    setSheetOpen(true);
  };

  const handleDecided = () => {
    fetchQueue(status);
  };

  const [ingesting, setIngesting] = useState(false);
  const [ingestNote, setIngestNote] = useState<{ ok: boolean; text: string } | null>(null);

  const handleIngest = async () => {
    setIngesting(true);
    setIngestNote(null);
    const r = await api.ingestAndProcess(10, "apify");
    if (r.error) {
      setIngestNote({ ok: false, text: r.message || "Ingestion failed." });
    } else {
      setIngestNote({
        ok: true,
        text: `Scraped ${r.processed} post${r.processed === 1 ? "" : "s"} from Facebook via Apify — ${r.flagged} flagged and added to the queue.`,
      });
      setStatus("open");
      fetchQueue("open");
    }
    setIngesting(false);
  };

  return (
    <>
      <PageHeader
        eyebrow="Casework"
        icon={Gavel}
        title="Review Queue"
        description="Every flagged case lands here for human review before any action is taken — the pipeline never acts on its own."
      >
        <div className="flex items-center gap-2">
          <Button
            variant={status === "open" ? "default" : "outline"}
            size="sm"
            onClick={() => setStatus("open")}
          >
            Open
          </Button>
          <Button
            variant={status === "closed" ? "default" : "outline"}
            size="sm"
            onClick={() => setStatus("closed")}
          >
            Decided
          </Button>
          <Button variant="ghost" size="icon" onClick={() => fetchQueue(status)} title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={handleIngest} disabled={ingesting}>
            {ingesting ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Download className="h-4 w-4 mr-1" />}
            {ingesting ? "Scraping…" : "Fetch from Facebook"}
          </Button>
        </div>
      </PageHeader>
      {ingesting && (
        <p className="text-xs text-muted-foreground -mt-3 mb-4">
          Running the Apify scraper and classifying each post — this usually takes one to three minutes.
        </p>
      )}
      {ingestNote && !ingesting && (
        <p className={`text-xs -mt-3 mb-4 ${ingestNote.ok ? "text-muted-foreground" : "text-destructive"}`}>
          {ingestNote.text}
        </p>
      )}

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Priority</TableHead>
              <TableHead>Content</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Confidence</TableHead>
              <TableHead>Platform</TableHead>
              <TableHead>Legal Match</TableHead>
              <TableHead>Signals</TableHead>
              <TableHead>Reported</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-64" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-20 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-10" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                </TableRow>
              ))
            ) : items.length > 0 ? (
              items.map((item) => {
                // Offences the text itself points to; category-only and removal-only
                // suggestions are shown in the case, not counted as a match here.
                const matched = (item.legal_matches ?? []).filter(
                  (m) => m.kind === "offence" && m.basis === "keywords"
                );
                const hasAny = (item.legal_matches ?? []).some((m) => m.id !== "unmapped");
                return (
                  <TableRow key={item.id} className="cursor-pointer" onClick={() => handleRowClick(item)}>
                    <TableCell>
                      {item.status === "closed" ? (
                        <StageBadge stage={item.stage} />
                      ) : (
                        <Badge variant="outline" className={priorityBadgeClass(item.priority)}>
                          {item.priority.toUpperCase()}
                        </Badge>
                      )}
                    </TableCell>
                    {/* truncate needs a block child inside a table cell - on the
                        <td> itself it is ignored and the text overflows instead. */}
                    <TableCell className="max-w-[360px]">
                      <p
                        className={`truncate text-muted-foreground ${
                          isArabicScript(item.text) ? "urdu-inline" : ""
                        }`}
                        title={item.text}
                      >
                        {item.text}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={categoryBadgeVariant(item.category)}>{item.category}</Badge>
                    </TableCell>
                    <TableCell>{item.confidence?.toFixed(0)}%</TableCell>
                    <TableCell>{item.platform}</TableCell>
                    <TableCell>
                      {matched.length > 0 ? (
                        <Badge variant="outline" className="gap-1 whitespace-nowrap font-mono text-[11px]">
                          <Scale className="h-3 w-3" /> {matched.map((m) => m.section).slice(0, 2).join(" · ")}
                          {matched.length > 2 && ` +${matched.length - 2}`}
                        </Badge>
                      ) : (
                        <span className="text-xs italic text-muted-foreground">
                          {hasAny ? "Reviewer to assess" : "—"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {!!item.campaign_flag && (
                        <Badge variant="destructive" className="gap-1" title="Possible coordinated campaign">
                          <Users className="h-3 w-3" />
                        </Badge>
                      )}
                      {!!item.sarcasm_flag && (
                        <Badge variant="outline" className="gap-1 ml-1" title="Sarcasm heuristic flagged">
                          <ShieldAlert className="h-3 w-3" />
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {format(new Date(item.created_at), "PP p")}
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                  No {status} cases in the review queue.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {!loading && (
        <p className="text-xs text-muted-foreground mt-2">
          Showing {items.length} of {total} {status} case{total === 1 ? "" : "s"}.
        </p>
      )}

      {selected && (
        <ReviewQueueDetailsSheet
          item={selected}
          isOpen={isSheetOpen}
          onOpenChange={setSheetOpen}
          onDecided={handleDecided}
        />
      )}
    </>
  );
}
