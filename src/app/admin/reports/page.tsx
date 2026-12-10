"use client";

import { useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { PageHeading } from "@/components/PageHeading";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { useApi } from "@/lib/client/api";
import { REVIEW_LABELS, type ReviewStatus } from "@/lib/shared/types";

const PRESETS: { title: string; body: string; status: ReviewStatus | "all"; min?: number }[] = [
  { title: "All current resumes", body: "Every student's latest resume with score, status and remarks.", status: "all" },
  { title: "Verified", body: "Resumes a reviewer verified: the shortlist for placement drives.", status: "verified" },
  { title: "Verified, 70+", body: "Verified resumes scoring 70 or more.", status: "verified", min: 70 },
  { title: "Needs changes", body: "Students who were asked to fix something, with the remarks.", status: "needs_changes" },
  { title: "Awaiting review", body: "The open queue, oldest first.", status: "pending" },
];

export default function Reports() {
  const [college, setCollege] = useState("");
  const { data } = useApi<{ colleges: string[] }>("/api/admin/resumes?limit=1&status=all");

  const href = (p: (typeof PRESETS)[number]) => {
    const qs = new URLSearchParams({ status: p.status, sort: p.status === "pending" ? "oldest" : "score_desc" });
    if (p.min !== undefined) qs.set("min", String(p.min));
    if (college) qs.set("college", college);
    return `/api/admin/export?${qs.toString()}`;
  };

  return (
    <>
      <PageHeading title="CSV Reports" subtitle="Downloads open in Excel or Google Sheets" />
      <div className="flex items-center gap-2 mb-5">
        <Select value={college} onChange={(e) => setCollege(e.target.value)} className="w-64" aria-label="College">
          <option value="">All colleges</option>
          {(data?.colleges || []).map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
      </div>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {PRESETS.map((p) => (
          <div key={p.title} className="rounded-xl border bg-card shadow-elev-2 hover:border-carbon-border-hi p-5 flex flex-col">
            <FileSpreadsheet size={20} strokeWidth={1.5} className="text-primary" />
            <h3 className="text-heading-sm mt-3">{p.title}</h3>
            <p className="text-body-sm text-muted-foreground mt-1 flex-1">{p.body}</p>
            <p className="text-xs text-muted-foreground mt-3">{p.status === "all" ? "Any status" : REVIEW_LABELS[p.status]}{p.min ? ` · score ${p.min}+` : ""}{college ? ` · ${college}` : ""}</p>
            <a href={href(p)} className="mt-4"><Button variant="outline" size="sm"><Download strokeWidth={1.5} /> Download CSV</Button></a>
          </div>
        ))}
      </div>
    </>
  );
}
