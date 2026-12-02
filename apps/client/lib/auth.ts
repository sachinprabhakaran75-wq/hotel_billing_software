import { cookies } from "next/headers";
import {
  verifySignedSessionToken,
  type AppSessionRole,
  type SessionPayload,
} from "@repo/firebase/admin";

export const SESSION_COOKIE_NAME = "hm_pos_session";

export async function getPosSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySignedSessionToken(token, ["pos", "admin"]);
}

export async function requireSessionRole(
  allowedRoles: readonly AppSessionRole[] = ["pos", "admin"],
): Promise<SessionPayload> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySignedSessionToken(token, allowedRoles);
  if (!session) {
    throw new Error("Unauthorized: POS authentication required.");
  }
  return session;
}
