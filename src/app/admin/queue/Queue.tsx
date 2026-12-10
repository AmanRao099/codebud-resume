"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { AiBadge } from "@/components/AiBadge";
import { Notice, PageHeading } from "@/components/PageHeading";
import { scoreTone } from "@/components/ScoreRing";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { api, timeAgo, useApi } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { REVIEW_LABELS, type ReviewStatus } from "@/lib/shared/types";
import type { AiExperience } from "@/lib/analyser/types";

interface Row {
  id: string;
  filename: string;
  uploaded_at: string;
  final_score: number;
  score: number;
  grade: string;
  status: ReviewStatus;
  reviewer_name: string | null;
  reviewed_at: string | null;
  skills: string[];
  skill_count: number;
  ai_level: AiExperience["level"] | null;
  student: { id: string; name: string; email: string; college: string; branch: string; grad_year: number | null };
}

const STATUSES: (ReviewStatus | "all")[] = ["pending", "needs_changes", "verified", "rejected", "all"];
const LIMIT = 25;

export function Queue() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const status = params.get("status") || "pending";
  const page = Math.max(Number(params.get("page")) || 1, 1);
  const [q, setQ] = useState(params.get("q") || "");

  // The filters live in the URL, so a reviewer can bookmark a view and the
  // review screen's "Save & next" follows the same queue.
  const query = useMemo(() => {
    const p = new URLSearchParams(params.toString());
    if (!p.get("status")) p.set("status", "pending");
    p.set("limit", String(LIMIT));
    return p.toString();
  }, [params]);
  const { data, error, loading, reload } = useApi<{ rows: Row[]; total: number; colleges: string[] }>(`/api/admin/resumes?${query}`);
  const outdated = useApi<{ remaining: number }>("/api/admin/reanalyse-outdated");
  const [upgrading, setUpgrading] = useState<{ done: number; failed: number } | null>(null);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);

  // Resumes read by an older analyser lack the newer checks (the AI one).
  // Re-analyse them in batches until none remain; reviews are kept.
  async function upgradeAll() {
    setUpgradeError(null);
    let done = 0;
    let failed = 0;
    setUpgrading({ done, failed });
    try {
      for (let i = 0; i < 500; i++) {
        const res = await api<{ done: number; failed: number; remaining: number }>("/api/admin/reanalyse-outdated", { method: "POST" });
        done += res.done;
        failed += res.failed;
        setUpgrading({ done, failed });
        outdated.setData({ remaining: res.remaining });
        if (!res.remaining || (!res.done && !res.failed)) break;
      }
      void reload();
    } catch (e) {
      setUpgradeError((e as Error).message);
    } finally {
      setUpgrading(null);
    }
  }

  function update(changes: Record<string, string | null>) {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "") p.delete(k);
      else p.set(k, v);
    }
    if (!("page" in changes)) p.delete("page");
    router.replace(`${path}?${p.toString()}`);
  }

  // Debounced search.
  useEffect(() => {
    if (q === (params.get("q") || "")) return;
    const t = setTimeout(() => update({ q }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const filterQs = new URLSearchParams(params.toString());
  filterQs.delete("page");
  filterQs.delete("limit");
  if (!filterQs.get("status")) filterQs.set("status", "pending");
  const pages = Math.max(1, Math.ceil((data?.total || 0) / LIMIT));

  return (
    <>
      <PageHeading
        title="Review Queue"
        subtitle="Open a resume to check the analyser's findings against the file and record a decision"
        actions={
          <a href={`/api/admin/export?${filterQs.toString()}`}>
            <Button variant="outline"><Download strokeWidth={1.5} /> Export CSV</Button>
          </a>
        }
      />

      <div className="flex flex-wrap gap-1.5 mb-4" role="tablist">
        {STATUSES.map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={status === s}
            onClick={() => update({ status: s })}
            className={cn(
              "px-3 py-1.5 rounded-md text-[13px] font-medium border mh-focus",
              status === s ? "bg-primary/10 text-primary border-primary/20" : "text-muted-foreground border-transparent hover:text-foreground hover:bg-accent/50",
            )}
          >
            {s === "all" ? "All" : REVIEW_LABELS[s]}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search size={15} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email, college or skill" className="pl-9" aria-label="Search" />
        </div>
        <Select value={params.get("college") || ""} onChange={(e) => update({ college: e.target.value })} className="w-56" aria-label="College">
          <option value="">All colleges</option>
          {(data?.colleges || []).map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Select
          value={`${params.get("min") || ""}-${params.get("max") || ""}`}
          onChange={(e) => {
            const [min, max] = e.target.value.split("-");
            update({ min: min || null, max: max || null });
          }}
          className="w-40"
          aria-label="Score"
        >
          <option value="-">Any score</option>
          <option value="85-100">85-100</option>
          <option value="70-84">70-84</option>
          <option value="50-69">50-69</option>
          <option value="0-49">Below 50</option>
        </Select>
        <Select value={params.get("ai") || ""} onChange={(e) => update({ ai: e.target.value })} className="w-48" aria-label="AI requirement">
          <option value="">AI: any</option>
          <option value="meets">AI requirement met</option>
          <option value="not_met">AI requirement not met</option>
          <option value="unchecked">AI not checked yet</option>
        </Select>
        <Select value={params.get("sort") || "newest"} onChange={(e) => update({ sort: e.target.value })} className="w-44" aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="score_desc">Highest score</option>
          <option value="score_asc">Lowest score</option>
        </Select>
      </div>

      {(upgrading || !!outdated.data?.remaining) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-ember-500/30 bg-ember-500/5 px-3.5 py-2.5 text-body-sm">
          <span className="text-muted-foreground">
            {upgrading
              ? `Checking AI experience… ${upgrading.done} done, ${outdated.data?.remaining ?? 0} left.`
              : `${outdated.data!.remaining} resume${outdated.data!.remaining === 1 ? " was" : "s were"} analysed before the AI experience check. Run it on them; reviews are kept.`}
          </span>
          <Button size="sm" variant="outline" onClick={upgradeAll} loading={!!upgrading}>Check AI experience</Button>
        </div>
      )}
      {upgradeError && <div className="mb-4"><Notice tone="error">{upgradeError}</Notice></div>}
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}

      <div className={cn("rounded-xl border bg-card shadow-elev-2 overflow-hidden", loading && "opacity-70")}>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>College</th>
                <th>Score</th>
                <th>AI</th>
                <th>Skills</th>
                <th>Status</th>
                <th>Uploaded</th>
              </tr>
            </thead>
            <tbody>
              {(data?.rows || []).map((r) => (
                <tr key={r.id} className="is-clickable" onClick={() => router.push(`/admin/resumes/${r.id}?${filterQs.toString()}`)}>
                  <td>
                    <div className="font-medium">{r.student.name}</div>
                    <div className="text-xs text-muted-foreground">{r.student.email}</div>
                  </td>
                  <td>
                    <div className="text-body-sm">{r.student.college || "—"}</div>
                    <div className="text-xs text-muted-foreground">{[r.student.branch, r.student.grad_year].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td>
                    <span className="numeric text-base font-semibold" style={{ color: scoreTone(r.final_score) }}>{r.final_score}</span>
                    {r.final_score !== r.score && <span className="numeric text-xs text-muted-foreground ml-1.5" title="Analyser score">({r.score})</span>}
                  </td>
                  <td><AiBadge level={r.ai_level} /></td>
                  <td className="max-w-[260px]">
                    <div className="text-xs text-muted-foreground truncate">{r.skills.join(", ") || "—"}{r.skill_count > r.skills.length ? ` +${r.skill_count - r.skills.length}` : ""}</div>
                  </td>
                  <td>
                    <StatusBadge status={r.status} />
                    {r.reviewer_name && <div className="text-[11px] text-muted-foreground mt-1">{r.reviewer_name}</div>}
                  </td>
                  <td className="text-muted-foreground whitespace-nowrap">{timeAgo(r.uploaded_at)}</td>
                </tr>
              ))}
              {data && !data.rows.length && (
                <tr>
                  <td colSpan={7} className="text-center text-muted-foreground py-12">
                    {status === "pending" ? "Nothing waiting for review. Nice work." : "No resumes match these filters."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-border text-xs text-muted-foreground">
          <span className="numeric">{data?.total ?? 0} resume{data?.total === 1 ? "" : "s"}</span>
          <div className="flex items-center gap-2">
            <Button size="icon-sm" variant="ghost" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })} aria-label="Previous page"><ChevronLeft /></Button>
            <span className="numeric">{page} / {pages}</span>
            <Button size="icon-sm" variant="ghost" disabled={page >= pages} onClick={() => update({ page: String(page + 1) })} aria-label="Next page"><ChevronRight /></Button>
          </div>
        </div>
      </div>
    </>
  );
}
