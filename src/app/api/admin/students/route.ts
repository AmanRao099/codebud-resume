import { db } from "@/lib/server/db";
import { handle, ok } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { colleges, escapeRegex } from "@/lib/server/admin";

/** Students with their current resume's score and review status. */
export const GET = handle(async (req: Request) => {
  await requireUser("admin");
  const p = new URL(req.url).searchParams;
  const q = (p.get("q") || "").trim().slice(0, 80);
  const college = (p.get("college") || "").slice(0, 120);
  const resume = p.get("resume"); // "with" | "without"
  const page = Math.max(Number(p.get("page")) || 1, 1);
  const limit = 50;

  const match: Record<string, unknown> = { role: "student" };
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: "i" };
    match.$or = [{ name: rx }, { email: rx }, { college: rx }, { branch: rx }];
  }
  if (college) match.college = { $regex: `^${escapeRegex(college)}$`, $options: "i" };

  const pipeline: Record<string, unknown>[] = [
    { $match: match },
    { $addFields: { sid: { $toString: "$_id" } } },
    {
      $lookup: {
        from: "resumes",
        localField: "sid",
        foreignField: "user_id",
        as: "cur",
        pipeline: [{ $match: { is_current: true } }, { $project: { "ats.score": 1, "review.status": 1, "review.score_override": 1, uploaded_at: 1 } }],
      },
    },
    { $addFields: { cur: { $first: "$cur" } } },
  ];
  if (resume === "with") pipeline.push({ $match: { cur: { $ne: null } } });
  if (resume === "without") pipeline.push({ $match: { cur: null } });
  pipeline.push(
    { $sort: { created_at: -1 } },
    { $facet: { rows: [{ $skip: (page - 1) * limit }, { $limit: limit }], total: [{ $count: "n" }] } },
  );

  const [res] = await (await db()).collection("users").aggregate(pipeline).toArray();
  const rows = (res?.rows || []).map((u: Record<string, any>) => ({
    id: String(u._id),
    name: u.name,
    email: u.email,
    phone: u.phone || "",
    college: u.college || "",
    branch: u.branch || "",
    grad_year: u.grad_year ?? null,
    created_at: u.created_at,
    last_login_at: u.last_login_at || null,
    disabled: !!u.disabled,
    resume: u.cur
      ? { id: String(u.cur._id), score: u.cur.review?.score_override ?? u.cur.ats?.score ?? 0, status: u.cur.review?.status || "pending", uploaded_at: u.cur.uploaded_at }
      : null,
  }));
  return ok({ rows, total: res?.total?.[0]?.n || 0, page, limit, colleges: await colleges() });
});
