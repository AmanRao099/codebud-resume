import "server-only";
import { GridFSBucket, MongoClient, ObjectId, type Db } from "mongodb";

/*
 * One client per process. In dev, Next reloads modules on every edit, so the
 * client is parked on globalThis or every save would open a new pool.
 *
 * Storage is MongoDB only: resume files live in GridFS (bucket `resume_files`)
 * beside the documents that describe them. No object store, no AWS: the free
 * Atlas tier holds it all (512 MB; see README for what that buys).
 */

const g = globalThis as unknown as {
  __resumeMongo?: Promise<MongoClient>;
  __resumeIndexes?: Promise<void>;
};

function client(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!g.__resumeMongo) {
    g.__resumeMongo = new MongoClient(uri, {
      // Serverless runs many small instances, each with its own pool. Keep
      // each pool small: the free Atlas tier allows 500 connections in total.
      maxPoolSize: Number(process.env.MONGODB_MAX_POOL) || (process.env.VERCEL ? 5 : 20),
      maxIdleTimeMS: 60_000,
      serverSelectionTimeoutMS: 8000,
      // An optional field left out stays out, rather than being stored as null.
      ignoreUndefined: true,
    })
      .connect()
      .catch((err) => {
        g.__resumeMongo = undefined;
        throw err;
      });
  }
  return g.__resumeMongo;
}

export async function db(): Promise<Db> {
  const database = (await client()).db(process.env.MONGODB_DB || "codebud_resume");
  if (!g.__resumeIndexes) {
    g.__resumeIndexes = ensureIndexes(database).catch((err) => {
      g.__resumeIndexes = undefined;
      console.error("[db] index creation failed", err);
    });
  }
  await g.__resumeIndexes;
  return database;
}

export async function bucket(): Promise<GridFSBucket> {
  return new GridFSBucket(await db(), { bucketName: "resume_files", chunkSizeBytes: 255 * 1024 });
}

async function ensureIndexes(d: Db) {
  await Promise.all([
    d.collection("users").createIndex({ email: 1 }, { unique: true }),
    d.collection("users").createIndex({ role: 1, created_at: -1 }),
    d.collection("users").createIndex({ college: 1 }),
    // At most one current resume per student.
    d.collection("resumes").createIndex(
      { user_id: 1 },
      { unique: true, partialFilterExpression: { is_current: true }, name: "one_current_per_user" },
    ),
    d.collection("resumes").createIndex({ user_id: 1, uploaded_at: -1 }),
    d.collection("resumes").createIndex({ is_current: 1, "review.status": 1, uploaded_at: -1 }),
    d.collection("resumes").createIndex({ is_current: 1, "ats.score": -1 }),
    d.collection("resumes").createIndex({ sha256: 1 }),
    d.collection("resumes").createIndex({ text_hash: 1 }),
    d.collection("throttle").createIndex({ until: 1 }, { expireAfterSeconds: 0 }),
    d.collection("upload_events").createIndex({ at: 1 }, { expireAfterSeconds: 24 * 3600 }),
    d.collection("upload_events").createIndex({ user_id: 1, at: -1 }),
  ]);
}

export function oid(id: string | null | undefined): ObjectId | null {
  if (!id) return null;
  return ObjectId.isValid(id) && String(new ObjectId(id)) === id ? new ObjectId(id) : null;
}

export { ObjectId };
