import "server-only";
import { createHash } from "crypto";
import { Readable } from "stream";

import { analyse, analyseKnown } from "@/lib/analyser";
import type { Analysis, Caption, ResumeKind } from "@/lib/analyser/types";
import type { Review, ResumeView } from "@/lib/shared/types";
import { bucket, db, ObjectId } from "./db";
import { HttpError } from "./http";
import type { UserDoc } from "./auth";

/*
 * Resume documents and their files.
 *
 * Every upload is its own document; one per student is `is_current` (partial
 * unique index). The file sits in GridFS, the analysis beside it, so nobody
 * re-parses on read. Only the latest KEEP_VERSIONS per student are kept, file
 * and all, so a free 512 MB cluster lasts: older versions are deleted.
 *
 * The file is only ever streamed through the API to its owner or an admin,
 * never by a public or long-lived link.
 */

/** Bump when the analyser changes in a way that alters results. */
export const ANALYSER_VERSION = 2; // 2: AI experience check
const KEEP_VERSIONS = 3;
const UPLOADS_PER_DAY = 10;

export interface ResumeDoc {
  _id: ObjectId;
  user_id: string;
  file_id: ObjectId;
  filename: string;
  kind: ResumeKind;
  size: number;
  sha256: string;
  text_hash: string;
  uploaded_at: Date;
  is_current: boolean;
  text: string;
  parsed: Analysis["parsed"];
  ats: Analysis["ats"];
  captions: Caption[];
  analyser_version: number;
  review: Omit<Review, "reviewed_at"> & { reviewed_at?: Date };
  review_history?: (Omit<Review, "reviewed_at"> & { reviewed_at?: Date })[];
}

export function safeFilename(name: string, kind: ResumeKind) {
  const base0 = (name || "").split(/[\\/]/).pop() || "";
  const base1 = base0.includes(".") ? base0.slice(0, base0.lastIndexOf(".")) : base0;
  const base = base1.replace(/[^A-Za-z0-9 ._()-]/g, "").replace(/^[ .]+|[ .]+$/g, "").slice(0, 80) || "resume";
  return `${base}.${kind}`;
}

export function finalScore(doc: Pick<ResumeDoc, "ats" | "review">) {
  const o = doc.review?.score_override;
  return typeof o === "number" ? o : doc.ats.score;
}

export function toView(doc: ResumeDoc, opts: { admin: boolean; withText?: boolean }): ResumeView {
  return {
    id: String(doc._id),
    user_id: doc.user_id,
    filename: doc.filename,
    kind: doc.kind,
    size: doc.size,
    uploaded_at: doc.uploaded_at.toISOString(),
    is_current: doc.is_current,
    // The AI check is a shortlisting decision: reviewers only.
    parsed: opts.admin ? doc.parsed : { ...doc.parsed, ai: undefined },
    ats: doc.ats,
    // Integrity captions name other accounts: reviewers only.
    captions: opts.admin ? doc.captions : doc.captions.filter((c) => !c.admin_only),
    review: {
      status: doc.review.status,
      remarks: doc.review.remarks,
      score_override: doc.review.score_override ?? null,
      reviewer_name: doc.review.reviewer_name,
      reviewed_at: doc.review.reviewed_at?.toISOString(),
      ...(opts.admin ? { checks: doc.review.checks || {}, reviewer_id: doc.review.reviewer_id } : {}),
    },
    final_score: finalScore(doc),
    ...(opts.withText ? { text: doc.text } : {}),
    ...(opts.admin ? { analyser_version: doc.analyser_version } : {}),
  };
}

const sha = (data: Uint8Array | string) => createHash("sha256").update(data).digest("hex");

/** Same words in the same order, whatever the layout or file format. */
function textHash(text: string) {
  const norm = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return norm.length < 200 ? "" : sha(norm);
}

function nameTokens(name: string) {
  return new Set(name.toLowerCase().split(/[^a-z]+/).filter((t) => t.length > 1));
}

/**
 * Reviewer-only findings that need the database: does this resume belong to
 * the account that sent it, and has anyone else sent the same thing?
 */
async function integrityCaptions(user: Pick<UserDoc, "_id" | "email" | "name">, a: Analysis, fileSha: string, tHash: string): Promise<Caption[]> {
  const d = await db();
  const out: Caption[] = [];
  const uid = String(user._id);

  if (a.parsed.email && a.parsed.email.toLowerCase() !== user.email.toLowerCase()) {
    out.push({ key: "int:email", area: "integrity", tone: "warn", admin_only: true, text: `Email on the resume (${a.parsed.email}) differs from the account email (${user.email}).` });
  }
  if (a.parsed.name) {
    const mine = nameTokens(user.name);
    const theirs = nameTokens(a.parsed.name);
    const shared = [...theirs].some((t) => mine.has(t));
    if (mine.size && theirs.size && !shared) {
      out.push({ key: "int:name", area: "integrity", tone: "warn", admin_only: true, text: `Name on the resume ("${a.parsed.name}") does not match the account name ("${user.name}").` });
    }
  }

  const clash = await d.collection<ResumeDoc>("resumes")
    .find({ user_id: { $ne: uid }, $or: [{ sha256: fileSha }, ...(tHash ? [{ text_hash: tHash }] : [])] }, { projection: { user_id: 1, sha256: 1 } })
    .limit(5)
    .toArray();
  if (clash.length) {
    const owners = await d.collection<UserDoc>("users")
      .find({ _id: { $in: clash.map((c) => new ObjectId(c.user_id)) } }, { projection: { name: 1, email: 1 } })
      .toArray();
    const who = owners.map((o) => `${o.name} <${o.email}>`).join(", ") || "a deleted account";
    const sameFile = clash.some((c) => c.sha256 === fileSha);
    out.push({
      key: "int:duplicate",
      area: "integrity",
      tone: "bad",
      admin_only: true,
      text: `${sameFile ? "Identical file" : "Same resume text"} also uploaded by ${who}.`,
    });
  } else {
    out.push({ key: "int:unique", area: "integrity", tone: "good", admin_only: true, text: "No other account has uploaded this resume." });
  }
  return out;
}

async function putFile(data: Uint8Array, filename: string, kind: ResumeKind, userId: string): Promise<ObjectId> {
  const b = await bucket();
  const stream = b.openUploadStream(filename, {
    metadata: { user_id: userId, kind, contentType: kind === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  });
  await new Promise<void>((resolve, reject) => {
    Readable.from(Buffer.from(data)).pipe(stream).on("finish", () => resolve()).on("error", reject);
  });
  return stream.id as ObjectId;
}

export async function readFile(fileId: ObjectId): Promise<Buffer> {
  const b = await bucket();
  const chunks: Buffer[] = [];
  for await (const chunk of b.openDownloadStream(fileId)) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

async function deleteFile(fileId: ObjectId) {
  try {
    await (await bucket()).delete(fileId);
  } catch {
    // Already gone: nothing to free.
  }
}

/** Upload, analyse and store; becomes the student's current resume. */
export async function storeUpload(user: UserDoc, filename: string, data: Uint8Array): Promise<ResumeDoc> {
  const d = await db();
  const uid = String(user._id);

  const recent = await d.collection("upload_events").countDocuments({ user_id: uid, at: { $gt: new Date(Date.now() - 24 * 3600 * 1000) } });
  if (recent >= UPLOADS_PER_DAY) {
    throw new HttpError(429, `You can upload ${UPLOADS_PER_DAY} times a day. Try again tomorrow.`);
  }

  const a = await analyse(filename, data); // throws ResumeError with a student-facing message
  const fileSha = sha(data);
  const tHash = textHash(a.text);
  const captions = [...a.captions, ...(await integrityCaptions(user, a, fileSha, tHash))];
  const fileId = await putFile(data, safeFilename(filename, a.kind), a.kind, uid);
  await d.collection("upload_events").insertOne({ user_id: uid, at: new Date() });

  const doc: Omit<ResumeDoc, "_id"> = {
    user_id: uid,
    file_id: fileId,
    filename: safeFilename(filename, a.kind),
    kind: a.kind,
    size: data.length,
    sha256: fileSha,
    text_hash: tHash,
    uploaded_at: new Date(),
    is_current: true,
    text: a.text,
    parsed: a.parsed,
    ats: a.ats,
    captions,
    analyser_version: ANALYSER_VERSION,
    review: { status: "pending" },
  };

  // Retire the old current first; the partial unique index allows one.
  await d.collection<ResumeDoc>("resumes").updateMany({ user_id: uid, is_current: true }, { $set: { is_current: false } });
  let inserted;
  try {
    inserted = await d.collection("resumes").insertOne(doc);
  } catch (err) {
    await deleteFile(fileId);
    throw err;
  }

  // Keep the newest KEEP_VERSIONS; delete the rest, files included.
  const old = await d.collection<ResumeDoc>("resumes")
    .find({ user_id: uid }, { projection: { _id: 1, file_id: 1 } })
    .sort({ uploaded_at: -1 })
    .skip(KEEP_VERSIONS)
    .toArray();
  for (const o of old) {
    await deleteFile(o.file_id);
    await d.collection("resumes").deleteOne({ _id: o._id });
  }

  return { ...doc, _id: inserted.insertedId };
}

/** Run the current analyser over a stored file again; keeps the review. */
export async function reanalyse(doc: ResumeDoc): Promise<ResumeDoc> {
  const d = await db();
  const data = await readFile(doc.file_id);
  const a = await analyseKnown(doc.kind, new Uint8Array(data));
  const user = await d.collection<UserDoc>("users").findOne({ _id: new ObjectId(doc.user_id) });
  const tHash = textHash(a.text);
  const captions = [...a.captions, ...(user ? await integrityCaptions(user, a, doc.sha256, tHash) : [])];
  const set = { text: a.text, parsed: a.parsed, ats: a.ats, captions, text_hash: tHash, analyser_version: ANALYSER_VERSION };
  await d.collection<ResumeDoc>("resumes").updateOne({ _id: doc._id }, { $set: set });
  return { ...doc, ...set };
}

/** Delete one resume and its file. Promotes the next newest to current. */
export async function removeResume(doc: ResumeDoc) {
  const d = await db();
  await deleteFile(doc.file_id);
  await d.collection("resumes").deleteOne({ _id: doc._id });
  if (doc.is_current) {
    const next = await d.collection<ResumeDoc>("resumes").find({ user_id: doc.user_id }).sort({ uploaded_at: -1 }).limit(1).next();
    if (next) await d.collection("resumes").updateOne({ _id: next._id }, { $set: { is_current: true } });
  }
}

/** Remove a student and everything stored about them. */
export async function purgeStudent(userId: ObjectId) {
  const d = await db();
  const docs = await d.collection<ResumeDoc>("resumes").find({ user_id: String(userId) }, { projection: { file_id: 1 } }).toArray();
  for (const doc of docs) await deleteFile(doc.file_id);
  await d.collection("resumes").deleteMany({ user_id: String(userId) });
  await d.collection("upload_events").deleteMany({ user_id: String(userId) });
  await d.collection("users").deleteOne({ _id: userId, role: "student" });
}
