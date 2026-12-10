import { handle, ok } from "@/lib/server/http";
import { logout } from "@/lib/server/auth";

export const POST = handle(async () => {
  await logout();
  return ok({});
});
