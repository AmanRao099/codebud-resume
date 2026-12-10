import { db } from "@/lib/server/db";
import { handle, ok } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { ANALYSER_VERSION, reanalyse, type ResumeDoc } from "@/lib/server/resumes";

export const maxDuration = 30;

const outdated = { is_current: true, analyser_version: { $lt: ANALYSER_VERSION } };

/** How many current resumes the analyser has improved on since they were read. */
export const GET = handle(async () => {
  await requireUser("admin");
  return ok({ remaining: await (await db()).collection("resumes").countDocuments(outdated) });
});

/*
 * Re-analyse a small batch of those, reviews kept. The page calls this until
 * nothing remains; batches keep each call well inside the function time limit.
 */
const BATCH = 10;
const BUDGET_MS = 20_000;

export const POST = handle(async () => {
  await requireUser("admin");
  const col = (await db()).collection<ResumeDoc>("resumes");
  const started = Date.now();
  const docs = await col.find(outdated).sort({ uploaded_at: -1 }).limit(BATCH).toArray();
  let done = 0;
  let failed = 0;
  for (const doc of docs) {
    if (Date.now() - started > BUDGET_MS) break;
    try {
      await reanalyse(doc);
      done++;
    } catch {
      // A file that no longer reads is stamped current so the loop moves on;
      // its old analysis stays as it was.
      await col.updateOne({ _id: doc._id }, { $set: { analyser_version: ANALYSER_VERSION } });
      failed++;
    }
  }
  return ok({ done, failed, remaining: await col.countDocuments(outdated) });
});
