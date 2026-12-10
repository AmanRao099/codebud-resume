import { z } from "zod";
import { db } from "@/lib/server/db";
import { body, handle, HttpError, ok } from "@/lib/server/http";
import { generatePassword, hashPassword, normalizeEmail, requireUser, type UserDoc } from "@/lib/server/auth";

export const GET = handle(async () => {
  const me = await requireUser("admin");
  const rows = await (await db()).collection<UserDoc>("users")
    .find({ role: "admin" }, { projection: { name: 1, email: 1, is_owner: 1, disabled: 1, created_at: 1, last_login_at: 1 } })
    .sort({ created_at: 1 })
    .toArray();
  return ok({
    me: me.id,
    can_manage: !!me.is_owner,
    rows: rows.map((r) => ({ id: String(r._id), name: r.name, email: r.email, is_owner: !!r.is_owner, disabled: !!r.disabled, created_at: r.created_at, last_login_at: r.last_login_at || null })),
  });
});

const Schema = z.object({ name: z.string().trim().min(2).max(80), email: z.string().trim().email().max(120) });

/** Owner only: add a reviewer. Returns a one-time password to hand over. */
export const POST = handle(async (req: Request) => {
  const me = await requireUser("admin");
  if (!me.is_owner) throw new HttpError(403, "Only the owner account can add reviewers.");
  const input = await body(req, Schema);
  const password = generatePassword(12);
  try {
    await (await db()).collection("users").insertOne({
      email: normalizeEmail(input.email),
      name: input.name,
      role: "admin",
      password_hash: await hashPassword(password),
      sv: 0,
      created_at: new Date(),
      created_by: me.id,
    });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new HttpError(409, "An account with this email already exists.");
    throw err;
  }
  return ok({ password });
});
