"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft, CheckCheck, CheckCircle2, Download, ExternalLink, FileText, History, PencilLine, RotateCw, Save, SkipForward, User, XCircle,
} from "lucide-react";
import { AiBadge } from "@/components/AiBadge";
import { CaptionList } from "@/components/Captions";
import { HiveLoaderScreen } from "@/components/HiveLoader";
import { Notice } from "@/components/PageHeading";
import { PdfViewer } from "@/components/PdfViewer";
import { ScoreBreakdown } from "@/components/ScoreBreakdown";
import { ScoreRing } from "@/components/ScoreRing";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, formatBytes, formatDate, timeAgo, useApi } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { REVIEW_LABELS, type CaptionCheck, type Review, type ResumeView, type ReviewStatus } from "@/lib/shared/types";

interface Detail {
  resume: ResumeView;
  history: Review[];
  student: { id: string; name: string; email: string; phone: string; college: string; branch: string; grad_year: number | null; created_at: string; disabled: boolean } | null;
  versions: { id: string; filename: string; uploaded_at: string; is_current: boolean; score: number; status: ReviewStatus }[];
  next_id: string | null;
}

const DECISIONS: { value: ReviewStatus; Icon: typeof CheckCircle2; cls: string; hint: string }[] = [
  { value: "verified", Icon: CheckCircle2, cls: "data-[on=true]:border-patina-500/50 data-[on=true]:bg-patina-500/10 data-[on=true]:text-patina-300", hint: "The resume is genuine and the findings hold." },
  { value: "needs_changes", Icon: PencilLine, cls: "data-[on=true]:border-ember-500/50 data-[on=true]:bg-ember-500/10 data-[on=true]:text-ember-500", hint: "Good enough to fix; tell the student what to change." },
  { value: "rejected", Icon: XCircle, cls: "data-[on=true]:border-destructive/50 data-[on=true]:bg-destructive/10 data-[on=true]:text-signal-400", hint: "Not acceptable (wrong person, copied, unreadable)." },
];

function Box({ title, icon, children, action, className }: { title: string; icon?: React.ReactNode; children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border bg-card shadow-elev-2 p-5", className)}>
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="text-heading-sm flex items-center gap-2">{icon}{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function ReviewScreen() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const qs = params.toString();
  const { data, error, loading, setData } = useApi<Detail>(`/api/admin/resumes/${id}${qs ? `?${qs}` : ""}`);

  const [view, setView] = useState<"file" | "text">("file");
  const [status, setStatus] = useState<ReviewStatus>("verified");
  const [remarks, setRemarks] = useState("");
  const [checks, setChecks] = useState<Record<string, CaptionCheck>>({});
  const [override, setOverride] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  // Load the saved review into the form whenever a different resume opens.
  useEffect(() => {
    const r = data?.resume;
    if (!r) return;
    setView(r.kind === "pdf" ? "file" : "text");
    setStatus(r.review.status === "pending" ? "verified" : r.review.status);
    setRemarks(r.review.remarks || "");
    setChecks(r.review.checks || {});
    setOverride(typeof r.review.score_override === "number" ? String(r.review.score_override) : "");
    setMsg(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.resume.id]);

  const captions = data?.resume.captions || [];
  const checked = useMemo(() => captions.filter((c) => checks[c.key]).length, [captions, checks]);
  const incorrect = useMemo(() => captions.filter((c) => checks[c.key] === "incorrect").length, [captions, checks]);

  if (loading && !data) return <HiveLoaderScreen />;
  if (!data) return <Notice tone="error">{error || "Could not load this resume."}</Notice>;
  const { resume: r, student } = data;
  const back = `/admin/queue${qs ? `?${qs}` : ""}`;

  async function save(goNext: boolean) {
    setBusy(goNext ? "next" : "save");
    setMsg(null);
    try {
      const overrideNum = override.trim() === "" ? null : Math.round(Number(override));
      if (overrideNum !== null && (Number.isNaN(overrideNum) || overrideNum < 0 || overrideNum > 100)) throw new Error("The score override must be a number from 0 to 100.");
      const res = await api<{ resume: ResumeView }>(`/api/admin/resumes/${r.id}/review`, {
        method: "POST",
        json: { status, remarks, checks, score_override: overrideNum },
      });
      if (goNext && data!.next_id) {
        router.push(`/admin/resumes/${data!.next_id}${qs ? `?${qs}` : ""}`);
        return;
      }
      setData({ ...data!, resume: { ...data!.resume, review: res.resume.review, final_score: res.resume.final_score } });
      setMsg({ tone: "success", text: goNext ? "Saved. That was the last one in this queue." : "Review saved." });
    } catch (err) {
      setMsg({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function rerun() {
    setBusy("rerun");
    setMsg(null);
    try {
      const res = await api<{ resume: ResumeView }>(`/api/admin/resumes/${r.id}/reanalyse`, { method: "POST" });
      setData({ ...data!, resume: { ...res.resume, review: data!.resume.review } });
      setMsg({ tone: "success", text: "Analysed again with the current analyser. Your checks are kept where the finding still exists." });
    } catch (err) {
      setMsg({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  }

  const confirmRest = () => {
    const next = { ...checks };
    for (const c of captions) if (!next[c.key]) next[c.key] = "confirmed";
    setChecks(next);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3 min-w-0">
          <Link href={back} className="p-2 rounded-md hover:bg-accent/50 text-muted-foreground hover:text-foreground" aria-label="Back to queue">
            <ArrowLeft size={18} strokeWidth={1.5} />
          </Link>
          <div className="min-w-0">
            <h2 className="text-xl font-bold truncate">{student?.name || "Deleted student"}</h2>
            <p className="text-sm text-muted-foreground truncate">{[student?.college, student?.branch, student?.grad_year].filter(Boolean).join(" · ") || "—"}</p>
          </div>
          <StatusBadge status={r.review.status} className="ml-1" />
          <AiBadge level={r.parsed.ai?.level} />
        </div>
        <div className="flex items-center gap-2">
          {!r.is_current && <span className="text-xs px-2 py-1 rounded-sm border border-ember-500/30 text-ember-500">Older version</span>}
          {data.next_id && (
            <Link href={`/admin/resumes/${data.next_id}${qs ? `?${qs}` : ""}`}>
              <Button variant="ghost" size="sm"><SkipForward strokeWidth={1.5} /> Skip</Button>
            </Link>
          )}
        </div>
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-6 items-start">
        {/* Document */}
        <section className="rounded-xl border bg-card shadow-elev-2 overflow-hidden xl:sticky xl:top-20">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-border">
            <div className="flex items-center gap-1">
              {r.kind === "pdf" && (
                <button onClick={() => setView("file")} className={cn("px-3 py-1.5 rounded-md text-[13px] font-medium border", view === "file" ? "bg-primary/10 text-primary border-primary/20" : "border-transparent text-muted-foreground hover:text-foreground")}>
                  Document
                </button>
              )}
              <button onClick={() => setView("text")} className={cn("px-3 py-1.5 rounded-md text-[13px] font-medium border", view === "text" ? "bg-primary/10 text-primary border-primary/20" : "border-transparent text-muted-foreground hover:text-foreground")}>
                Extracted text
              </button>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-xs text-muted-foreground mr-2 hidden sm:inline">{r.filename} · {formatBytes(r.size)}</span>
              {r.kind === "pdf" && (
                <a href={`/api/files/${r.id}`} target="_blank" rel="noopener" className="p-2 rounded-md hover:bg-accent/50 text-muted-foreground hover:text-foreground" title="Open in a new tab"><ExternalLink size={15} strokeWidth={1.5} /></a>
              )}
              <a href={`/api/files/${r.id}?download=1`} className="p-2 rounded-md hover:bg-accent/50 text-muted-foreground hover:text-foreground" title="Download"><Download size={15} strokeWidth={1.5} /></a>
            </div>
          </div>
          {view === "file" && r.kind === "pdf" ? (
            <PdfViewer key={r.id} src={`/api/files/${r.id}`} title={`Resume of ${student?.name || "student"}`} className="w-full h-[78vh]" />
          ) : (
            <div className="h-[78vh] overflow-y-auto mh-scroll px-5 py-4">
              {r.kind === "docx" && (
                <p className="text-xs text-muted-foreground mb-3">Word files cannot be shown in the browser. This is the text the analyser read; download the file to see its layout.</p>
              )}
              <pre className="resume-text text-foreground/90">{r.text || "No text could be extracted."}</pre>
            </div>
          )}
        </section>

        {/* Analysis + decision */}
        <div className="space-y-6 min-w-0">
          <Box
            title="Analyser score"
            action={
              <Button variant="ghost" size="sm" onClick={rerun} loading={busy === "rerun"} title="Run the current analyser on this file again">
                <RotateCw strokeWidth={1.5} /> Re-analyse
              </Button>
            }
          >
            <div className="flex items-center gap-5">
              <ScoreRing score={r.ats.score} label={r.ats.grade} size={104} />
              <div className="flex-1 min-w-0"><ScoreBreakdown components={r.ats.components} /></div>
            </div>
          </Box>

          <Box
            title="Verify the findings"
            icon={<CheckCheck size={16} strokeWidth={1.5} className="text-primary" />}
            action={
              <span className="flex items-center gap-2">
                <span className="numeric text-xs text-muted-foreground">{checked}/{captions.length} checked{incorrect ? ` · ${incorrect} wrong` : ""}</span>
                <Button variant="outline" size="xs" onClick={confirmRest} disabled={checked === captions.length}>Confirm rest</Button>
              </span>
            }
          >
            <p className="text-xs text-muted-foreground mb-4">
              Compare each caption with the resume. Tick what is right, cross what the analyser got wrong. Integrity findings are only shown to reviewers.
            </p>
            <CaptionList captions={captions} checks={checks} onCheck={(key, value) => setChecks((c) => {
              const next = { ...c };
              if (value) next[key] = value;
              else delete next[key];
              return next;
            })} />
          </Box>

          <Box title="Decision">
            <div className="grid sm:grid-cols-3 gap-2">
              {DECISIONS.map(({ value, Icon, cls }) => (
                <button
                  key={value}
                  type="button"
                  data-on={status === value}
                  onClick={() => setStatus(value)}
                  className={cn("flex items-center gap-2 rounded-md border border-border px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground mh-focus", cls)}
                >
                  <Icon size={16} strokeWidth={1.75} /> {REVIEW_LABELS[value]}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">{DECISIONS.find((d) => d.value === status)?.hint}</p>

            <label htmlFor="remarks" className="block text-body-sm font-medium mt-5 mb-1.5">
              Remarks to the student {status !== "verified" && <span className="text-signal-400">*</span>}
            </label>
            <Textarea id="remarks" rows={4} maxLength={2000} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder={status === "verified" ? "Optional: a note the student will see." : "What should the student change? They will see this."} />

            <div className="flex flex-wrap items-end gap-4 mt-4">
              <div>
                <label htmlFor="override" className="block text-body-sm font-medium mb-1.5">Score override</label>
                <Input id="override" type="number" min={0} max={100} value={override} onChange={(e) => setOverride(e.target.value)} placeholder={String(r.ats.score)} className="w-28" />
              </div>
              <p className="text-xs text-muted-foreground flex-1 min-w-[160px] pb-2">Leave empty to keep the analyser&apos;s {r.ats.score}. Set it if the analyser misread the resume.</p>
            </div>

            {msg && <div className="mt-4"><Notice tone={msg.tone}>{msg.text}</Notice></div>}

            <div className="flex flex-wrap gap-2 mt-5">
              <Button onClick={() => save(true)} loading={busy === "next"} disabled={!!busy}>
                <Save strokeWidth={1.75} /> {data.next_id ? "Save & next" : "Save"}
              </Button>
              {data.next_id && (
                <Button variant="outline" onClick={() => save(false)} loading={busy === "save"} disabled={!!busy}>Save only</Button>
              )}
            </div>
          </Box>

          {student && (
            <Box title="Student" icon={<User size={16} strokeWidth={1.5} className="text-primary" />}>
              <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-body-sm">
                <dt className="text-muted-foreground">Email</dt><dd className="break-all">{student.email}</dd>
                <dt className="text-muted-foreground">Phone</dt><dd>{student.phone || "—"}</dd>
                <dt className="text-muted-foreground">College</dt><dd>{student.college || "—"}</dd>
                <dt className="text-muted-foreground">Branch</dt><dd>{student.branch || "—"}</dd>
                <dt className="text-muted-foreground">Graduating</dt><dd className="numeric">{student.grad_year || "—"}</dd>
                <dt className="text-muted-foreground">Joined</dt><dd>{formatDate(student.created_at)}</dd>
              </dl>
              {student.disabled && <p className="text-xs text-signal-400 mt-3">This account is disabled.</p>}
            </Box>
          )}

          <Box title="Versions & history" icon={<History size={16} strokeWidth={1.5} className="text-primary" />}>
            <ul className="space-y-1.5">
              {data.versions.map((v) => (
                <li key={v.id}>
                  <Link
                    href={`/admin/resumes/${v.id}${qs ? `?${qs}` : ""}`}
                    className={cn("flex items-center gap-3 rounded-md border px-3 py-2 hover:bg-accent/40", v.id === r.id ? "border-primary/25 bg-primary/5" : "border-border")}
                  >
                    <FileText size={14} strokeWidth={1.5} className="text-muted-foreground shrink-0" />
                    <span className="flex-1 min-w-0 text-body-sm truncate">{v.filename}</span>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">{v.is_current ? "current · " : ""}{timeAgo(v.uploaded_at)}</span>
                    <span className="numeric text-xs w-6 text-right">{v.score}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {data.history.length > 0 && (
              <ul className="mt-4 pt-4 border-t border-border space-y-3">
                {data.history.map((h, i) => (
                  <li key={i} className="text-body-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={h.status} />
                      <span className="text-xs text-muted-foreground">{h.reviewer_name} · {formatDate(h.reviewed_at)}</span>
                      {typeof h.score_override === "number" && <span className="numeric text-xs text-muted-foreground">score set to {h.score_override}</span>}
                    </div>
                    {h.remarks && <p className="text-muted-foreground mt-1.5 whitespace-pre-wrap">{h.remarks}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Box>
        </div>
      </div>
    </>
  );
}
