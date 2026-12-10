import { z } from "zod";
import { body, handle, ok } from "@/lib/server/http";
import { login } from "@/lib/server/auth";

const Schema = z.object({ email: z.string().trim().min(3).max(120), password: z.string().min(1).max(128) });

export const POST = handle(async (req: Request) => {
  const { email, password } = await body(req, Schema);
  return ok({ user: await login(email, password) });
});
