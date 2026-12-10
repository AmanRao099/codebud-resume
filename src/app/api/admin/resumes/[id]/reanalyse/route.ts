import { db, oid } from "@/lib/server/db";
import { handle, HttpError, ok } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { reanalyse, toView, type ResumeDoc } from "@/lib/server/resumes";

export const maxDuration = 30;

/** Run the current analyser over the stored file again. The review is kept. */
export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser("admin");
  const id = oid((await ctx.params).id);
  const doc = id && (await (await db()).collection<ResumeDoc>("resumes").findOne({ _id: id }));
  if (!doc) throw new HttpError(404, "That resume was not found.");
  const fresh = await reanalyse(doc);
  return ok({ resume: toView(fresh, { admin: true, withText: true }) });
});
