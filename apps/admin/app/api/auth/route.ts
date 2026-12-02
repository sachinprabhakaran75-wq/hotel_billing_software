import { NextResponse } from "next/server";
import {
  createSignedSessionToken,
  isPinConfigured,
  verifyPinMatchesEnv,
} from "@repo/firebase/admin";
import { getAdminSession, SESSION_COOKIE_NAME } from "../../../lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const configured = isPinConfigured("ADMIN_ACCESS_PIN");
  const session = await getAdminSession();
  return NextResponse.json({
    authenticated: Boolean(session),
    configured,
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { pin?: unknown };
    const pin = typeof body?.pin === "string" ? body.pin : "";
    const result = verifyPinMatchesEnv(pin, "ADMIN_ACCESS_PIN");

    if (!result.configured) {
      return NextResponse.json(
        {
          error:
            "Server authentication is not configured. Set ADMIN_ACCESS_PIN in your environment.",
        },
        { status: 503 },
      );
    }

    if (!result.valid) {
      return NextResponse.json(
        { error: "Invalid administrator PIN." },
        { status: 401 },
      );
    }

    const token = createSignedSessionToken("admin");
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
