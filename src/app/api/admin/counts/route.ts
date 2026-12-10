import { db } from "@/lib/server/db";
import { handle, ok } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";

/** The two numbers in the admin top bar. Cheap: two indexed counts. */
export const GET = handle(async () => {
  const user = await requireUser("admin");
  const resumes = (await db()).collection("resumes");
  const [pending, total] = await Promise.all([
    resumes.countDocuments({ is_current: true, "review.status": "pending" }),
    resumes.countDocuments({ is_current: true }),
  ]);
  return ok({ user, pending, total });
});
