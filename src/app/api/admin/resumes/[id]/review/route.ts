import { z } from "zod";
import { db, oid } from "@/lib/server/db";
import { body, handle, HttpError, ok } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { toView, type ResumeDoc } from "@/lib/server/resumes";

const Schema = z.object({
  status: z.enum(["pending", "verified", "needs_changes", "rejected"]),
  remarks: z.string().trim().max(2000).optional().default(""),
  checks: z.record(z.string().max(40), z.enum(["confirmed", "incorrect"])).optional().default({}),
  score_override: z.number().int().min(0).max(100).nullable().optional(),
});

/**
 * Record a reviewer's verdict. The remarks are shown to the student; the
 * per-caption checks are the reviewer's verification of each analyser
 * finding. Every verdict is appended to the history, so a changed mind is
 * visible rather than overwritten.
 */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const me = await requireUser("admin");
  const id = oid((await ctx.params).id);
  const input = await body(req, Schema);
  if ((input.status === "needs_changes" || input.status === "rejected") && !input.remarks) {
    throw new HttpError(400, "Tell the student what to change: remarks are required for this decision.");
  }
  const d = await db();
  const doc = id && (await d.collection<ResumeDoc>("resumes").findOne({ _id: id }, { projection: { captions: 1 } }));
  if (!doc) throw new HttpError(404, "That resume was not found. The student may have replaced or deleted it.");
  const known = new Set(doc.captions.map((c) => c.key));
  const checks = Object.fromEntries(Object.entries(input.checks).filter(([k]) => known.has(k)));

  const review = {
    status: input.status,
    remarks: input.remarks,
    checks,
    score_override: input.score_override ?? null,
    reviewer_id: me.id,
    reviewer_name: me.name,
    reviewed_at: new Date(),
  };
  const updated = await d.collection<ResumeDoc>("resumes").findOneAndUpdate(
    { _id: doc._id },
    { $set: { review }, $push: { review_history: { $each: [review], $slice: -20 } } },
    { returnDocument: "after" },
  );
  if (!updated) throw new HttpError(404, "That resume was not found.");
  return ok({ resume: toView(updated, { admin: true }) });
});
