import "server-only";
import type { Document } from "mongodb";
import { db } from "./db";
import type { ReviewStatus } from "@/lib/shared/types";

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export interface QueueFilter {
  status?: ReviewStatus | "all";
  q?: string;
  college?: string;
  min?: number;
  max?: number;
  /** The AI shortlisting check: met, not met, or not yet run on that resume. */
  ai?: "meets" | "not_met" | "unchecked";
  sort?: "newest" | "oldest" | "score_desc" | "score_asc";
  page?: number;
  limit?: number;
}

const SORTS: Record<NonNullable<QueueFilter["sort"]>, Document> = {
  newest: { uploaded_at: -1 },
  oldest: { uploaded_at: 1 },
  score_desc: { final_score: -1, uploaded_at: -1 },
  score_asc: { final_score: 1, uploaded_at: 1 },
};

/**
 * Current resumes joined with their students, filtered and paged. One
 * builder for the queue, the export and "next pending", so they can never
 * disagree about what a filter means.
 */
export function queuePipeline(f: QueueFilter, opts: { page: boolean } = { page: true }): Document[] {
  const match: Document = { is_current: true };
  if (f.status && f.status !== "all") match["review.status"] = f.status;
  if (f.ai === "meets") match["parsed.ai.meets"] = true;
  else if (f.ai === "not_met") match["parsed.ai.meets"] = false;
  else if (f.ai === "unchecked") match["parsed.ai"] = { $exists: false };
  const pipeline: Document[] = [
    { $match: match },
    { $addFields: { final_score: { $ifNull: ["$review.score_override", "$ats.score"] }, uid: { $toObjectId: "$user_id" } } },
  ];
  const score: Document = {};
  if (typeof f.min === "number" && !Number.isNaN(f.min)) score.$gte = f.min;
  if (typeof f.max === "number" && !Number.isNaN(f.max)) score.$lte = f.max;
  if (Object.keys(score).length) pipeline.push({ $match: { final_score: score } });
  pipeline.push(
    { $lookup: { from: "users", localField: "uid", foreignField: "_id", as: "student", pipeline: [{ $project: { name: 1, email: 1, college: 1, branch: 1, grad_year: 1, phone: 1, disabled: 1 } }] } },
    { $unwind: "$student" },
  );
  const studentMatch: Document = {};
  if (f.college) studentMatch["student.college"] = { $regex: `^${escapeRegex(f.college)}$`, $options: "i" };
  if (f.q) {
    const rx = { $regex: escapeRegex(f.q.trim()), $options: "i" };
    studentMatch.$or = [{ "student.name": rx }, { "student.email": rx }, { "student.college": rx }, { "parsed.skills": rx }];
  }
  if (Object.keys(studentMatch).length) pipeline.push({ $match: studentMatch });
  pipeline.push({ $sort: SORTS[f.sort || "newest"] });
  if (opts.page) {
    const limit = Math.min(Math.max(f.limit || 25, 1), 100);
    const page = Math.max(f.page || 1, 1);
    pipeline.push({
      $facet: {
        rows: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $project: { text: 0, captions: 0, review_history: 0, "parsed.summary": 0, "parsed.education": 0 } },
        ],
        total: [{ $count: "n" }],
      },
    });
  }
  return pipeline;
}

export function parseFilter(url: URL): QueueFilter {
  const p = url.searchParams;
  const num = (k: string) => (p.get(k) === null || p.get(k) === "" ? undefined : Number(p.get(k)));
  const status = p.get("status");
  const sort = p.get("sort");
  const ai = p.get("ai");
  return {
    status: (["pending", "verified", "needs_changes", "rejected", "all"].includes(status || "") ? status : "all") as QueueFilter["status"],
    q: (p.get("q") || "").slice(0, 80) || undefined,
    college: (p.get("college") || "").slice(0, 120) || undefined,
    min: num("min"),
    max: num("max"),
    ai: (["meets", "not_met", "unchecked"].includes(ai || "") ? ai : undefined) as QueueFilter["ai"],
    sort: (["newest", "oldest", "score_desc", "score_asc"].includes(sort || "") ? sort : "newest") as QueueFilter["sort"],
    page: num("page"),
    limit: num("limit"),
  };
}

export async function colleges(): Promise<string[]> {
  const d = await db();
  const rows = await d.collection("users").distinct("college", { role: "student", college: { $nin: [null, ""] } });
  return (rows as string[]).sort((a, b) => a.localeCompare(b));
}
