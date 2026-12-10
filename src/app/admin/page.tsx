"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, CircleAlert } from "lucide-react";
import { Columns, HBars } from "@/components/admin/Bars";
import { HiveLoaderScreen } from "@/components/HiveLoader";
import { Notice, PageHeading, StatCard } from "@/components/PageHeading";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { timeAgo, useApi } from "@/lib/client/api";
import type { ReviewStatus } from "@/lib/shared/types";

interface Overview {
  students: number;
  new_students: number;
  resumes: number;
  avg_score: number;
  uploads_week: number;
  flagged: number;
  status: Record<ReviewStatus, number>;
  bands: { label: string; n: number }[];
  top_skills: { skill: string; n: number }[];
  common_gaps: { key: string; n: number; text: string; tone: string }[];
  components: { key: string; label: string; pct: number }[];
  daily: { day: string; n: number }[];
  recent: { id: string; name: string; college: string; uploaded_at: string; score: number; status: ReviewStatus }[];
}

function Panel({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card shadow-elev-2 hover:border-carbon-border-hi p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="text-heading-sm">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

const GAPS: Record<string, string> = {
  read: "Little or no readable text",
  name: "No name at the top",
  email: "No email address",
  phone: "No phone number",
  linkedin: "No LinkedIn link",
  github: "No GitHub link",
  sections: "No standard section headings",
  experience: "Experience section with no entries",
  projects: "Projects section with no entries",
  "edu:none": "Degree not readable",
  skills: "Fewer than 6 recognised skills",
  verbs: "Few bullets start with action verbs",
  quantified: "Few or no quantified results",
  length: "Too short or too long",
  pages: "More than two pages",
  bullets: "Few or no bullet points",
  "first-person": "Written in first person",
};

function gapLabel(key: string, text: string) {
  return GAPS[key] || text;
}

function last14(daily: { day: string; n: number }[]) {
  const map = new Map(daily.map((d) => [d.day, d.n]));
  const out = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    out.push({ label: String(d.getDate()), n: map.get(key) || 0, title: `${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}: ${map.get(key) || 0} uploads` });
  }
  return out;
}

export default function AdminOverview() {
  const { data, error, loading } = useApi<Overview>("/api/admin/overview");
  if (loading && !data) return <HiveLoaderScreen />;
  if (!data) return <Notice tone="error">{error || "Could not load the overview."}</Notice>;
  const reviewed = data.status.verified + data.status.needs_changes + data.status.rejected;

  return (
    <>
      <PageHeading
        title="Overview"
        subtitle="Every student's current resume, at a glance"
        actions={
          <Link href="/admin/queue?status=pending&sort=oldest">
            <Button>Start reviewing <ArrowRight strokeWidth={1.75} /></Button>
          </Link>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label="Students" value={data.students} hint={`+${data.new_students} this week`} />
        <StatCard label="Resumes" value={data.resumes} hint={`${data.uploads_week} uploads this week`} />
        <StatCard label="Average score" value={data.avg_score} hint="out of 100" />
        <StatCard label="Awaiting review" value={data.status.pending} hint={`${reviewed} reviewed`} accent />
        <StatCard label="Integrity flags" value={data.flagged} hint="name, email or duplicate" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mt-6">
        <Panel title="Review status">
          <ul className="space-y-2.5">
            {(["pending", "verified", "needs_changes", "rejected"] as ReviewStatus[]).map((s) => (
              <li key={s}>
                <Link href={`/admin/queue?status=${s}`} className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 -mx-2 hover:bg-accent/40">
                  <StatusBadge status={s} />
                  <span className="numeric text-sm">{data.status[s]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Score distribution">
          <Columns cols={data.bands.map((b) => ({ label: b.label, n: b.n, title: `Score ${b.label}: ${b.n} resumes` }))} caption="Final score of each current resume" />
        </Panel>
        <Panel title="Uploads, last 14 days">
          <Columns cols={last14(data.daily)} caption="Day of month (IST)" />
        </Panel>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mt-6">
        <Panel title="Average by area">
          <HBars rows={data.components.map((c) => ({ label: c.label, n: c.pct }))} max={100} unit="%" />
        </Panel>
        <Panel title="Most common skills">
          <HBars rows={data.top_skills.map((s) => ({ label: s.skill, n: s.n, title: `${s.skill}: on ${s.n} resumes` }))} />
        </Panel>
        <Panel title="Most common gaps">
          {data.common_gaps.length ? (
            <ul className="space-y-2">
              {data.common_gaps.map((g) => (
                <li key={g.key} className="flex items-start gap-2.5" title={`${g.n} resumes`}>
                  {g.tone === "bad" ? <CircleAlert size={14} strokeWidth={2} className="text-signal-400 mt-0.5 shrink-0" /> : <AlertTriangle size={14} strokeWidth={2} className="text-ember-500 mt-0.5 shrink-0" />}
                  <span className="text-body-sm flex-1 min-w-0">{gapLabel(g.key, g.text)}</span>
                  <span className="numeric text-xs text-muted-foreground">{g.n}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body-sm text-muted-foreground">No gaps yet.</p>
          )}
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Latest uploads" action={<Link href="/admin/queue" className="text-xs text-primary hover:underline underline-offset-4">Open queue</Link>}>
          {data.recent.length ? (
            <div className="-mx-5 -mb-5 overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr><th>Student</th><th>College</th><th>Score</th><th>Status</th><th>Uploaded</th></tr>
                </thead>
                <tbody>
                  {data.recent.map((r) => (
                    <tr key={r.id} className="is-clickable" onClick={() => (window.location.href = `/admin/resumes/${r.id}`)}>
                      <td className="font-medium">{r.name}</td>
                      <td className="text-muted-foreground">{r.college || "—"}</td>
                      <td className="numeric">{r.score}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td className="text-muted-foreground">{timeAgo(r.uploaded_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-body-sm text-muted-foreground">No resumes yet. Share the sign-up link with students.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
