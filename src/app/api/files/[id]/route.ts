import { db, oid } from "@/lib/server/db";
import { handle, HttpError } from "@/lib/server/http";
import { requireUser } from "@/lib/server/auth";
import { readFile, type ResumeDoc } from "@/lib/server/resumes";

/*
 * The resume file, streamed with the caller's session: the student who owns
 * it or an admin. Never cached by shared caches. PDFs open inline (the review
 * screen frames them); .docx always downloads.
 */
export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const me = await requireUser();
  const id = oid((await ctx.params).id);
  const doc = id && (await (await db()).collection<ResumeDoc>("resumes").findOne({ _id: id }, { projection: { text: 0, captions: 0, parsed: 0 } }));
  if (!doc || (me.role !== "admin" && doc.user_id !== me.id)) throw new HttpError(404, "That file was not found.");

  const data = await readFile(doc.file_id);
  const download = new URL(req.url).searchParams.has("download") || doc.kind !== "pdf";
  const type = doc.kind === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": type,
      "Content-Length": String(data.length),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${doc.filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
    },
  });
});
