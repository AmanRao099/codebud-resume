"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Ban, ChevronLeft, ChevronRight, KeyRound, RotateCcw, Search, Trash2 } from "lucide-react";
import { Notice, PageHeading } from "@/components/PageHeading";
import { scoreTone } from "@/components/ScoreRing";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { api, timeAgo, useApi } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import type { ReviewStatus } from "@/lib/shared/types";

interface Row {
  id: string;
  name: string;
  email: string;
  phone: string;
  college: string;
  branch: string;
  grad_year: number | null;
  created_at: string;
  last_login_at: string | null;
  disabled: boolean;
  resume: { id: string; score: number; status: ReviewStatus; uploaded_at: string } | null;
}

export default function Students() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [college, setCollege] = useState("");
  const [resume, setResume] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: React.ReactNode } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(q);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const url = `/api/admin/students?${new URLSearchParams({ q: debounced, college, resume, page: String(page) }).toString()}`;
  const { data, error, loading, reload } = useApi<{ rows: Row[]; total: number; limit: number; colleges: string[] }>(url);
  const pages = Math.max(1, Math.ceil((data?.total || 0) / (data?.limit || 50)));

  async function act(s: Row, action: "disable" | "enable" | "reset_password" | "delete") {
    const prompts = {
      disable: `Disable ${s.name}? They are signed out and cannot sign in until enabled.`,
      enable: null,
      reset_password: `Reset ${s.name}'s password? They are signed out everywhere and need the new password you will be shown.`,
      delete: `Delete ${s.name} and every resume they uploaded? This cannot be undone.`,
    };
    if (prompts[action] && !window.confirm(prompts[action]!)) return;
    setBusy(s.id + action);
    setMsg(null);
    try {
      if (action === "delete") {
        await api(`/api/admin/students/${s.id}`, { method: "DELETE" });
        setMsg({ tone: "success", text: `${s.name} was deleted.` });
      } else {
        const res = await api<{ password?: string }>(`/api/admin/students/${s.id}`, { method: "PATCH", json: { action } });
        if (res.password) {
          setMsg({ tone: "success", text: <>New password for {s.email}: <code className="numeric text-foreground bg-carbon-input px-1.5 py-0.5 rounded-sm select-all">{res.password}</code> Share it with the student privately; it is not shown again.</> });
        }
      }
      await reload();
    } catch (err) {
      setMsg({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeading title="Students" subtitle="Everyone who signed up, with their current resume" />
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search size={15} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email, college or branch" className="pl-9" aria-label="Search students" />
        </div>
        <Select value={college} onChange={(e) => { setCollege(e.target.value); setPage(1); }} className="w-56" aria-label="College">
          <option value="">All colleges</option>
          {(data?.colleges || []).map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Select value={resume} onChange={(e) => { setResume(e.target.value); setPage(1); }} className="w-48" aria-label="Resume">
          <option value="">With or without resume</option>
          <option value="with">Uploaded a resume</option>
          <option value="without">No resume yet</option>
        </Select>
      </div>
      {(msg || error) && <div className="mb-4"><Notice tone={msg?.tone || "error"}>{msg?.text || error}</Notice></div>}
      <div className={cn("rounded-xl border bg-card shadow-elev-2 overflow-hidden", loading && "opacity-70")}>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr><th>Student</th><th>College</th><th>Resume</th><th>Joined</th><th>Last sign-in</th><th className="text-right">Actions</th></tr>
            </thead>
            <tbody>
              {(data?.rows || []).map((s) => (
                <tr key={s.id} className={s.disabled ? "opacity-60" : ""}>
                  <td>
                    <div className="font-medium">{s.name}{s.disabled && <span className="ml-2 text-[11px] text-signal-400">disabled</span>}</div>
                    <div className="text-xs text-muted-foreground">{s.email}{s.phone ? ` · ${s.phone}` : ""}</div>
                  </td>
                  <td>
                    <div className="text-body-sm">{s.college || "—"}</div>
                    <div className="text-xs text-muted-foreground">{[s.branch, s.grad_year].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td>
                    {s.resume ? (
                      <Link href={`/admin/resumes/${s.resume.id}?status=all`} className="flex items-center gap-2.5 hover:underline underline-offset-4">
                        <span className="numeric font-semibold" style={{ color: scoreTone(s.resume.score) }}>{s.resume.score}</span>
                        <StatusBadge status={s.resume.status} />
                      </Link>
                    ) : (
                      <span className="text-xs text-muted-foreground">Not uploaded</span>
                    )}
                  </td>
                  <td className="text-muted-foreground whitespace-nowrap">{timeAgo(s.created_at)}</td>
                  <td className="text-muted-foreground whitespace-nowrap">{timeAgo(s.last_login_at)}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Button size="icon-sm" variant="ghost" title="Reset password" onClick={() => act(s, "reset_password")} loading={busy === s.id + "reset_password"}><KeyRound strokeWidth={1.5} /></Button>
                      {s.disabled ? (
                        <Button size="icon-sm" variant="ghost" title="Enable" onClick={() => act(s, "enable")} loading={busy === s.id + "enable"}><RotateCcw strokeWidth={1.5} /></Button>
                      ) : (
                        <Button size="icon-sm" variant="ghost" title="Disable" onClick={() => act(s, "disable")} loading={busy === s.id + "disable"}><Ban strokeWidth={1.5} /></Button>
                      )}
                      <Button size="icon-sm" variant="ghost" title="Delete student and resumes" className="hover:text-signal-400" onClick={() => act(s, "delete")} loading={busy === s.id + "delete"}><Trash2 strokeWidth={1.5} /></Button>
                    </div>
                  </td>
                </tr>
              ))}
              {data && !data.rows.length && (
                <tr><td colSpan={6} className="text-center text-muted-foreground py-12">No students match.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-border text-xs text-muted-foreground">
          <span className="numeric">{data?.total ?? 0} student{data?.total === 1 ? "" : "s"}</span>
          <div className="flex items-center gap-2">
            <Button size="icon-sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft /></Button>
            <span className="numeric">{page} / {pages}</span>
            <Button size="icon-sm" variant="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight /></Button>
          </div>
        </div>
      </div>
    </>
  );
}
