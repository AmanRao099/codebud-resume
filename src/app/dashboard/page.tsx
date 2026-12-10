"use client";

import { useState } from "react";
import { Download, ExternalLink, GraduationCap, Lightbulb, MessageSquareText, Trash2, Wrench } from "lucide-react";
import { CaptionList } from "@/components/Captions";
import { HiveLoaderScreen } from "@/components/HiveLoader";
import { HoneycombBand } from "@/components/HoneycombField";
import { Notice } from "@/components/PageHeading";
import { ScoreBreakdown } from "@/components/ScoreBreakdown";
import { ScoreRing } from "@/components/ScoreRing";
import { StatusBadge } from "@/components/StatusBadge";
import { Uploader } from "@/components/student/Uploader";
import { Button } from "@/components/ui/button";
import { api, formatBytes, formatDate, timeAgo, useApi } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import type { ResumeView, SessionUser } from "@/lib/shared/types";

interface Mine {
  current: ResumeView | null;
  history: ResumeView[];
}

const REVIEW_COPY = {
  pending: "A reviewer from the MyCodeBud team will check your resume against the analysis. Meanwhile, work through the fixes below.",
  verified: "A reviewer checked your resume and verified it.",
  needs_changes: "A reviewer asked for changes. Make them, then upload the new version.",
  rejected: "A reviewer could not accept this resume. Read their remarks, fix it and upload again.",
};

function Panel({ title, icon, children, className, action }: { title: string; icon?: React.ReactNode; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={cn("rounded-xl border bg-card shadow-elev-2 hover:border-carbon-border-hi", className)}>
      <div className="flex items-center justify-between gap-3 px-5 pt-5">
        <h3 className="text-heading-sm flex items-center gap-2">{icon}{title}</h3>
        {action}
      </div>
      <div className="px-5 pb-5 pt-4">{children}</div>
    </section>
  );
}

export default function StudentDashboard() {
  const me = useApi<{ user: SessionUser }>("/api/me");
  const { data, error, loading, reload, setData } = useApi<Mine>("/api/resume");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  if (loading && !data) return <HiveLoaderScreen />;

  const first = (me.data?.user.name || "").split(" ")[0];
  const cur = data?.current || null;

  async function remove(id: string) {
    if (!window.confirm("Delete this resume? The file and its analysis are removed for good.")) return;
    setDeleting(id);
    setActionError("");
    try {
      await api(`/api/resume/${id}`, { method: "DELETE" });
      await reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <main className="relative px-4 lg:px-8 py-8 mx-auto max-w-7xl">
      <HoneycombBand top="0" height={200} />
      <div className="relative z-10">
        <div className="mb-8">
          <h1 className="text-heading-lg">{first ? `Hi, ${first}` : "Your resume"}</h1>
          <p className="text-body text-muted-foreground mt-1">
            {cur ? "Here is how a hiring system reads your resume, and what to fix first." : "Upload your resume to get an ATS score and a list of fixes. It is free."}
          </p>
        </div>

        {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
        {actionError && <div className="mb-4"><Notice tone="error">{actionError}</Notice></div>}

        {!cur ? (
          <div className="max-w-2xl">
            <Uploader onDone={(r) => setData({ current: r, history: data?.current ? [data.current, ...(data.history || [])] : data?.history || [] })} />
            <p className="text-xs text-muted-foreground mt-4">
              Tip: export from Word, Google Docs or LaTeX as a text PDF. A scanned photo of a page cannot be read by any ATS.
            </p>
          </div>
        ) : (
          <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
            <div className="space-y-6 min-w-0">
              {/* Score */}
              <section className="rounded-xl border bg-card shadow-elev-2 p-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                  <ScoreRing score={cur.final_score} label={cur.ats.grade} />
                  <div className="min-w-0 flex-1">
                    <p className="text-label">ATS score</p>
                    <p className="text-heading-md mt-1 truncate">{cur.filename}</p>
                    <p className="text-body-sm text-muted-foreground mt-1">
                      Uploaded {timeAgo(cur.uploaded_at)} · {formatBytes(cur.size)}
                      {cur.parsed.page_count ? ` · ${cur.parsed.page_count} page${cur.parsed.page_count === 1 ? "" : "s"}` : ""}
                    </p>
                    {typeof cur.review.score_override === "number" && cur.review.score_override !== cur.ats.score && (
                      <p className="text-xs text-muted-foreground mt-1">Analyser said {cur.ats.score}; your reviewer set it to {cur.review.score_override}.</p>
                    )}
                    <div className="flex flex-wrap gap-2 mt-4">
                      <StatusBadge status={cur.review.status} />
                    </div>
                  </div>
                  <div className="flex sm:flex-col gap-2">
                    {cur.kind === "pdf" && (
                      <a href={`/api/files/${cur.id}`} target="_blank" rel="noopener"><Button variant="outline" size="sm" className="w-full"><ExternalLink strokeWidth={1.5} /> Open</Button></a>
                    )}
                    <a href={`/api/files/${cur.id}?download=1`}><Button variant="outline" size="sm" className="w-full"><Download strokeWidth={1.5} /> Download</Button></a>
                  </div>
                </div>
                <div className="mt-6 pt-6 border-t border-border">
                  <ScoreBreakdown components={cur.ats.components} />
                </div>
              </section>

              {/* Fixes */}
              {cur.ats.suggestions.length > 0 && (
                <Panel title="Fix these first" icon={<Wrench size={16} strokeWidth={1.5} className="text-primary" />}>
                  <ol className="space-y-2.5">
                    {cur.ats.suggestions.map((s, i) => (
                      <li key={i} className="flex gap-3">
                        <span className="numeric text-xs text-primary mt-0.5 w-4 shrink-0">{i + 1}</span>
                        <span className="text-body-sm">{s}</span>
                      </li>
                    ))}
                  </ol>
                </Panel>
              )}

              {/* Findings */}
              <Panel title="What the analyser found" icon={<Lightbulb size={16} strokeWidth={1.5} className="text-primary" />}>
                <CaptionList captions={cur.captions} compact />
              </Panel>

              {/* Parsed */}
              <Panel title="Read from your resume" icon={<GraduationCap size={16} strokeWidth={1.5} className="text-primary" />}>
                <div className="space-y-5">
                  <div>
                    <p className="text-label mb-2">Skills ({cur.parsed.skills.length})</p>
                    {cur.parsed.skills.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {cur.parsed.skills.map((s) => (
                          <span key={s} className="text-xs px-2 py-1 rounded-sm border border-border bg-carbon-input text-foreground">{s}</span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-body-sm text-muted-foreground">No skills recognised. Name your languages, frameworks and tools in a Skills section.</p>
                    )}
                  </div>
                  {cur.parsed.education.length > 0 && (
                    <div>
                      <p className="text-label mb-2">Education</p>
                      <ul className="space-y-1.5">
                        {cur.parsed.education.map((e, i) => (
                          <li key={i} className="text-body-sm flex flex-wrap gap-x-3">
                            <span className="text-foreground font-medium">{e.degree}</span>
                            {e.score && <span className="numeric text-muted-foreground">{e.score}</span>}
                            {e.year && <span className="numeric text-muted-foreground">{e.year}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </Panel>
            </div>

            <div className="space-y-6">
              <Panel title="Review" icon={<MessageSquareText size={16} strokeWidth={1.5} className="text-primary" />}>
                <StatusBadge status={cur.review.status} />
                <p className="text-body-sm text-muted-foreground mt-3">{REVIEW_COPY[cur.review.status]}</p>
                {cur.review.remarks && (
                  <div className="mt-4 rounded-md border border-primary/20 bg-primary/5 px-3.5 py-3">
                    <p className="text-label !text-[10px] text-primary">Reviewer remarks</p>
                    <p className="text-body-sm mt-1.5 whitespace-pre-wrap">{cur.review.remarks}</p>
                  </div>
                )}
                {cur.review.reviewed_at && (
                  <p className="text-xs text-muted-foreground mt-3">
                    {cur.review.reviewer_name ? `${cur.review.reviewer_name}, ` : ""}{formatDate(cur.review.reviewed_at)}
                  </p>
                )}
              </Panel>

              <Uploader compact onDone={() => void reload()} />

              <Panel title="Versions">
                <ul className="space-y-2">
                  {[cur, ...(data?.history || [])].map((r) => (
                    <li key={r.id} className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
                      <span className="numeric text-sm font-semibold w-8 text-center">{r.final_score}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-body-sm truncate">{r.filename}</span>
                        <span className="block text-xs text-muted-foreground">{r.is_current ? "Current · " : ""}{timeAgo(r.uploaded_at)}</span>
                      </span>
                      <a href={`/api/files/${r.id}?download=1`} title="Download" className="p-1.5 rounded-sm text-muted-foreground hover:text-foreground hover:bg-accent/50"><Download size={14} strokeWidth={1.5} /></a>
                      <button onClick={() => void remove(r.id)} disabled={deleting === r.id} title="Delete" className="p-1.5 rounded-sm text-muted-foreground hover:text-signal-400 hover:bg-destructive/10 disabled:opacity-40">
                        <Trash2 size={14} strokeWidth={1.5} />
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-muted-foreground mt-3">Your latest three uploads are kept.</p>
              </Panel>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
