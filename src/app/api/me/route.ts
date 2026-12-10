import { z } from "zod";
import { db, oid } from "@/lib/server/db";
import { body, handle, ok } from "@/lib/server/http";
import { requireUser, type UserDoc } from "@/lib/server/auth";

export const GET = handle(async () => {
  const me = await requireUser();
  const doc = await (await db()).collection<UserDoc>("users").findOne(
    { _id: oid(me.id)! },
    { projection: { password_hash: 0, sv: 0 } },
  );
  return ok({
    user: me,
    profile: doc && {
      name: doc.name,
      email: doc.email,
      phone: doc.phone || "",
      college: doc.college || "",
      branch: doc.branch || "",
      grad_year: doc.grad_year ?? null,
      created_at: doc.created_at,
    },
  });
});

const Patch = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(20).optional().default(""),
  college: z.string().trim().max(120).optional().default(""),
  branch: z.string().trim().max(80).optional().default(""),
  grad_year: z.coerce.number().int().min(2000).max(2100).nullable().optional(),
});

export const PATCH = handle(async (req: Request) => {
  const me = await requireUser();
  const input = await body(req, Patch);
  await (await db()).collection<UserDoc>("users").updateOne(
    { _id: oid(me.id)! },
    input.grad_year
      ? { $set: { name: input.name, phone: input.phone, college: input.college, branch: input.branch, grad_year: input.grad_year } }
      : { $set: { name: input.name, phone: input.phone, college: input.college, branch: input.branch }, $unset: { grad_year: "" } },
  );
  return ok({});
});
