import { db, oid } from "@/lib/server/db";
import { handle, HttpError, ok } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { removeResume, type ResumeDoc } from "@/lib/server/resumes";

/** A student deletes one of their own resumes, file and analysis. */
export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const me = await requireUser("student");
  const id = oid((await ctx.params).id);
  const doc = id && (await (await db()).collection<ResumeDoc>("resumes").findOne({ _id: id, user_id: me.id }));
  if (!doc) throw new HttpError(404, "That resume was not found.");
  await removeResume(doc);
  return ok({});
});
