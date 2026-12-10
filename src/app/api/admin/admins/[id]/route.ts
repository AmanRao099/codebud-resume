import { z } from "zod";
import { db, oid } from "@/lib/server/db";
import { body, handle, HttpError, ok } from "@/lib/server/http";
import { generatePassword, hashPassword, requireUser, type UserDoc } from "@/lib/server/auth";

const Schema = z.object({ action: z.enum(["disable", "enable", "reset_password"]) });

/** Owner only: disable, re-enable or reset another reviewer. */
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const me = await requireUser("admin");
  if (!me.is_owner) throw new HttpError(403, "Only the owner account can manage reviewers.");
  const id = oid((await ctx.params).id);
  if (!id || String(id) === me.id) throw new HttpError(400, "Manage your own account from Settings.");
  const { action } = await body(req, Schema);
  const users = (await db()).collection<UserDoc>("users");
  const admin = await users.findOne({ _id: id, role: "admin" });
  if (!admin) throw new HttpError(404, "That reviewer was not found.");
  if (admin.is_owner) throw new HttpError(400, "The owner account cannot be changed here.");
  if (action === "reset_password") {
    const password = generatePassword(12);
    await users.updateOne({ _id: id }, { $set: { password_hash: await hashPassword(password) }, $inc: { sv: 1 } });
    return ok({ password });
  }
  await users.updateOne({ _id: id }, action === "disable" ? { $set: { disabled: true }, $inc: { sv: 1 } } : { $unset: { disabled: "" } });
  return ok({});
});
