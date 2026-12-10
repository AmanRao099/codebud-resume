import { db } from "@/lib/server/db";
import { handle, ok } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { colleges, parseFilter, queuePipeline } from "@/lib/server/admin";

/** The review queue: current resumes, filtered, with their students. */
export const GET = handle(async (req: Request) => {
  await requireUser("admin");
  const f = parseFilter(new URL(req.url));
  const [res] = await (await db()).collection("resumes").aggregate(queuePipeline(f)).toArray();
  const rows = (res?.rows || []).map((r: Record<string, any>) => ({
    id: String(r._id),
    user_id: r.user_id,
    filename: r.filename,
    kind: r.kind,
    uploaded_at: r.uploaded_at,
    score: r.ats?.score ?? 0,
    grade: r.ats?.grade,
    final_score: r.final_score,
    status: r.review?.status || "pending",
    reviewer_name: r.review?.reviewer_name || null,
    reviewed_at: r.review?.reviewed_at || null,
    skills: (r.parsed?.skills || []).slice(0, 6),
    skill_count: (r.parsed?.skills || []).length,
    ai_level: r.parsed?.ai?.level ?? null,
    student: { id: String(r.student._id), name: r.student.name, email: r.student.email, college: r.student.college || "", branch: r.student.branch || "", grad_year: r.student.grad_year ?? null },
  }));
  return ok({ rows, total: res?.total?.[0]?.n || 0, colleges: await colleges() });
});
