import { z } from "zod";
import { db, oid } from "@/lib/server/db";
import { body, handle, HttpError, ok } from "@/lib/server/http";
import { generatePassword, hashPassword, requireUser, type UserDoc } from "@/lib/server/auth";
import { purgeStudent } from "@/lib/server/resumes";

const Schema = z.object({ action: z.enum(["disable", "enable", "reset_password"]) });

/**
 * Account actions on a student. A reset returns a one-time password for the
 * admin to hand over (there is no email service: the platform stays free),
 * and signs the student out everywhere.
 */
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser("admin");
  const id = oid((await ctx.params).id);
  const { action } = await body(req, Schema);
  const users = (await db()).collection<UserDoc>("users");
  const student = id && (await users.findOne({ _id: id, role: "student" }));
  if (!student) throw new HttpError(404, "That student was not found.");

  if (action === "reset_password") {
    const password = generatePassword(10);
    await users.updateOne({ _id: student._id }, { $set: { password_hash: await hashPassword(password) }, $inc: { sv: 1 } });
    await (await db()).collection("throttle").deleteMany({ _id: { $regex: `^login:${student.email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\||$)` } as never });
    return ok({ password });
  }
  await users.updateOne({ _id: student._id }, action === "disable" ? { $set: { disabled: true }, $inc: { sv: 1 } } : { $unset: { disabled: "" } });
  return ok({});
});

/** Delete a student, every resume and every file. Not reversible. */
export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser("admin");
  const id = oid((await ctx.params).id);
  const student = id && (await (await db()).collection<UserDoc>("users").findOne({ _id: id, role: "student" }, { projection: { _id: 1 } }));
  if (!student) throw new HttpError(404, "That student was not found.");
  await purgeStudent(student._id);
  return ok({});
});
