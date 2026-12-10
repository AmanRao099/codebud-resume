import { db } from "@/lib/server/db";
import { handle, ok } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";

const BANDS = [
  { label: "0-39", min: 0, max: 39 },
  { label: "40-59", min: 40, max: 59 },
  { label: "60-69", min: 60, max: 69 },
  { label: "70-84", min: 70, max: 84 },
  { label: "85-100", min: 85, max: 100 },
];

/** Everything the Overview page shows, in one round trip. */
export const GET = handle(async () => {
  await requireUser("admin");
  const d = await db();
  const resumes = d.collection("resumes");
  const week = new Date(Date.now() - 7 * 24 * 3600 * 1000);

  const [students, newStudents, [agg], uploadsWeek, recent, daily] = await Promise.all([
    d.collection("users").countDocuments({ role: "student" }),
    d.collection("users").countDocuments({ role: "student", created_at: { $gt: week } }),
    resumes.aggregate([
      { $match: { is_current: true } },
      { $addFields: { final_score: { $ifNull: ["$review.score_override", "$ats.score"] } } },
      {
        $facet: {
          status: [{ $group: { _id: "$review.status", n: { $sum: 1 } } }],
          score: [{ $group: { _id: null, avg: { $avg: "$final_score" }, n: { $sum: 1 } } }],
          bands: [{ $bucket: { groupBy: "$final_score", boundaries: [0, 40, 60, 70, 85, 101], default: "other", output: { n: { $sum: 1 } } } }],
          skills: [{ $unwind: "$parsed.skills" }, { $group: { _id: "$parsed.skills", n: { $sum: 1 } } }, { $sort: { n: -1, _id: 1 } }, { $limit: 12 }],
          gaps: [
            { $unwind: "$captions" },
            { $match: { "captions.tone": { $in: ["bad", "warn"] }, "captions.admin_only": { $ne: true } } },
            { $group: { _id: "$captions.key", n: { $sum: 1 }, text: { $first: "$captions.text" }, tone: { $first: "$captions.tone" } } },
            { $sort: { n: -1 } },
            { $limit: 8 },
          ],
          flagged: [{ $match: { captions: { $elemMatch: { area: "integrity", tone: { $in: ["bad", "warn"] } } } } }, { $count: "n" }],
          components: [
            { $unwind: "$ats.components" },
            { $group: { _id: "$ats.components.key", label: { $first: "$ats.components.label" }, avg: { $avg: "$ats.components.score" }, max: { $first: "$ats.components.max" } } },
          ],
        },
      },
    ]).toArray(),
    resumes.countDocuments({ uploaded_at: { $gt: week } }),
    resumes.aggregate([
      { $match: { is_current: true } },
      { $sort: { uploaded_at: -1 } },
      { $limit: 8 },
      { $addFields: { uid: { $toObjectId: "$user_id" } } },
      { $lookup: { from: "users", localField: "uid", foreignField: "_id", as: "s", pipeline: [{ $project: { name: 1, college: 1 } }] } },
      { $unwind: "$s" },
      { $project: { uploaded_at: 1, "ats.score": 1, "review.status": 1, "review.score_override": 1, name: "$s.name", college: "$s.college" } },
    ]).toArray(),
    resumes.aggregate([
      { $match: { uploaded_at: { $gt: new Date(Date.now() - 14 * 24 * 3600 * 1000) } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$uploaded_at", timezone: "Asia/Kolkata" } }, n: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]).toArray(),
  ]);

  const status = Object.fromEntries((agg?.status || []).map((s: { _id: string; n: number }) => [s._id || "pending", s.n]));
  const bandCounts = new Map((agg?.bands || []).map((b: { _id: number; n: number }) => [b._id, b.n]));
  const order = ["Readable by ATS", "Contact details", "Standard sections", "Technical skills", "Impact & achievements", "Length & format"];

  return ok({
    students,
    new_students: newStudents,
    resumes: agg?.score?.[0]?.n || 0,
    avg_score: Math.round(agg?.score?.[0]?.avg || 0),
    uploads_week: uploadsWeek,
    flagged: agg?.flagged?.[0]?.n || 0,
    status: {
      pending: status.pending || 0,
      verified: status.verified || 0,
      needs_changes: status.needs_changes || 0,
      rejected: status.rejected || 0,
    },
    bands: BANDS.map((b) => ({ label: b.label, n: bandCounts.get(b.min) || 0 })),
    top_skills: (agg?.skills || []).map((s: { _id: string; n: number }) => ({ skill: s._id, n: s.n })),
    common_gaps: (agg?.gaps || []).map((g: { _id: string; n: number; text: string; tone: string }) => ({ key: g._id, n: g.n, text: g.text, tone: g.tone })),
    components: (agg?.components || [])
      .map((c: { _id: string; label: string; avg: number; max: number }) => ({ key: c._id, label: c.label, pct: c.max ? Math.round((c.avg / c.max) * 100) : 0 }))
      .sort((a: { label: string }, b: { label: string }) => order.indexOf(a.label) - order.indexOf(b.label)),
    daily: daily.map((r) => ({ day: r._id, n: r.n })),
    recent: recent.map((r) => ({
      id: String(r._id),
      name: r.name,
      college: r.college || "",
      uploaded_at: r.uploaded_at,
      score: r.review?.score_override ?? r.ats?.score ?? 0,
      status: r.review?.status || "pending",
    })),
  });
});
