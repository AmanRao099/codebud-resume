import { db, oid, ObjectId } from "@/lib/server/db";
import { handle, HttpError, ok } from "@/lib/server/http";
import { requireUser, type UserDoc } from "@/lib/server/auth";
import { toView, type ResumeDoc } from "@/lib/server/resumes";
import { parseFilter, queuePipeline } from "@/lib/server/admin";

/**
 * One resume for review: the analysis with reviewer-only captions and the
 * extracted text, the student, their other versions, the review history, and
 * the next resume in the same filtered queue (for "Save & next").
 */
export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser("admin");
  const id = oid((await ctx.params).id);
  const d = await db();
  const doc = id && (await d.collection<ResumeDoc>("resumes").findOne({ _id: id }));
  if (!doc) throw new HttpError(404, "That resume was not found. The student may have replaced or deleted it.");

  const student = await d.collection<UserDoc>("users").findOne(
    { _id: new ObjectId(doc.user_id) },
    { projection: { password_hash: 0, sv: 0 } },
  );
  const versions = await d.collection<ResumeDoc>("resumes")
    .find({ user_id: doc.user_id }, { projection: { filename: 1, uploaded_at: 1, is_current: 1, "ats.score": 1, "review.status": 1 } })
    .sort({ uploaded_at: -1 })
    .toArray();

  // The next resume after this one in the queue the reviewer came from.
  const f = parseFilter(new URL(req.url));
  const order = await d.collection("resumes")
    .aggregate([...queuePipeline(f, { page: false }), { $project: { _id: 1 } }, { $limit: 2000 }])
    .toArray();
  const at = order.findIndex((r) => String(r._id) === String(doc._id));
  const after = at >= 0 ? order.slice(at + 1) : order;
  const next = after.find((r) => String(r._id) !== String(doc._id));

  return ok({
    resume: toView(doc, { admin: true, withText: true }),
    history: (doc.review_history || []).map((h) => ({ ...h, reviewed_at: h.reviewed_at?.toISOString() })).reverse(),
    student: student && {
      id: String(student._id),
      name: student.name,
      email: student.email,
      phone: student.phone || "",
      college: student.college || "",
      branch: student.branch || "",
      grad_year: student.grad_year ?? null,
      created_at: student.created_at,
      disabled: !!student.disabled,
    },
    versions: versions.map((v) => ({
      id: String(v._id),
      filename: v.filename,
      uploaded_at: v.uploaded_at,
      is_current: v.is_current,
      score: v.ats?.score ?? 0,
      status: v.review?.status || "pending",
    })),
    next_id: next ? String(next._id) : null,
  });
});
