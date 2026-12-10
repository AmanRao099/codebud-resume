import { db, oid } from "@/lib/server/db";
import { fail, handle, HttpError, ok } from "@/lib/server/http";
import { requireUser, type UserDoc } from "@/lib/server/auth";
import { storeUpload, toView, type ResumeDoc } from "@/lib/server/resumes";
import { MAX_FILE_BYTES, ResumeError } from "@/lib/analyser";

// pdf.js on a dense two-page resume takes a second or two; leave headroom.
export const maxDuration = 30;

/** The student's current resume and their earlier versions. */
export const GET = handle(async () => {
  const me = await requireUser("student");
  const docs = await (await db()).collection<ResumeDoc>("resumes")
    .find({ user_id: me.id }, { projection: { text: 0 } })
    .sort({ uploaded_at: -1 })
    .toArray();
  const views = docs.map((d) => toView(d as ResumeDoc, { admin: false }));
  return ok({ current: views.find((v) => v.is_current) ?? null, history: views.filter((v) => !v.is_current) });
});

/** Upload a resume (multipart, field "file"). It is analysed straight away. */
export const POST = handle(async (req: Request) => {
  const me = await requireUser("student");
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_FILE_BYTES + 64 * 1024) throw new HttpError(413, "Resume files must be 4 MB or smaller.");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, "Send the resume as a file upload.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Choose a PDF or .docx file to upload.");
  if (file.size > MAX_FILE_BYTES) throw new HttpError(413, "Resume files must be 4 MB or smaller.");

  const user = await (await db()).collection<UserDoc>("users").findOne({ _id: oid(me.id)! });
  if (!user) throw new HttpError(401, "Your session has ended. Sign in again.");
  try {
    const doc = await storeUpload(user, file.name, new Uint8Array(await file.arrayBuffer()));
    return ok({ resume: toView(doc, { admin: false }) });
  } catch (err) {
    if (err instanceof ResumeError) return fail(422, err.message);
    throw err;
  }
});
