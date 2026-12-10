import { db } from "@/lib/server/db";
import { handle } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { parseFilter, queuePipeline } from "@/lib/server/admin";
import { REVIEW_LABELS, type ReviewStatus } from "@/lib/shared/types";
import { AI_LEVEL_LABELS } from "@/lib/analyser/ai";
import type { AiEvidence, AiExperience } from "@/lib/analyser/types";

/** CSV of the queue under the same filters the reviewer is looking at. */
export const GET = handle(async (req: Request) => {
  await requireUser("admin");
  const f = parseFilter(new URL(req.url));
  const rows = await (await db()).collection("resumes")
    .aggregate([...queuePipeline(f, { page: false }), { $limit: 20000 }, { $project: { text: 0, captions: 0, review_history: 0 } }])
    .toArray();

  // Excel runs cells that start with = + - @ as formulas; prefix them.
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ["Name", "Email", "Phone", "College", "Branch", "Graduation year", "ATS score", "Grade", "Final score", "AI requirement", "AI experience", "AI evidence", "Review status", "Reviewer", "Reviewed at", "Remarks", "Skills", "Resume email", "Resume phone", "LinkedIn", "GitHub", "Uploaded at"];
  const lines = [header.map(cell).join(",")];
  for (const r of rows) {
    lines.push([
      r.student.name, r.student.email, r.student.phone, r.student.college, r.student.branch, r.student.grad_year,
      r.ats?.score, r.ats?.grade, r.final_score,
      r.parsed?.ai ? (r.parsed.ai.meets ? "Met" : "Not met") : "Not checked",
      r.parsed?.ai ? AI_LEVEL_LABELS[r.parsed.ai.level as AiExperience["level"]] : "",
      (r.parsed?.ai?.evidence || []).filter((e: AiEvidence) => e.tier !== "skills").slice(0, 3).map((e: AiEvidence) => e.line).join(" | "),
      REVIEW_LABELS[(r.review?.status || "pending") as ReviewStatus],
      r.review?.reviewer_name, r.review?.reviewed_at ? new Date(r.review.reviewed_at).toISOString() : "", r.review?.remarks,
      (r.parsed?.skills || []).join("; "), r.parsed?.email, r.parsed?.phone, r.parsed?.linkedin, r.parsed?.github,
      new Date(r.uploaded_at).toISOString(),
    ].map(cell).join(","));
  }
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="resume-screening-${stamp}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
});
