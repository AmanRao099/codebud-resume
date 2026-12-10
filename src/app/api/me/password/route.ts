import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, oid } from "@/lib/server/db";
import { body, handle, HttpError, ok } from "@/lib/server/http";
import { changePassword, requireUser, type UserDoc } from "@/lib/server/auth";

const Schema = z.object({ current: z.string().min(1).max(128), next: z.string().min(8, "Use at least 8 characters").max(128) });

/** Change your own password. Signs out every other device. */
export const POST = handle(async (req: Request) => {
  const me = await requireUser();
  const { current, next } = await body(req, Schema);
  const id = oid(me.id)!;
  const doc = await (await db()).collection<UserDoc>("users").findOne({ _id: id });
  if (!doc || !(await bcrypt.compare(current, doc.password_hash))) throw new HttpError(400, "Your current password is not right.");
  await changePassword(id, next, true);
  return ok({});
});
