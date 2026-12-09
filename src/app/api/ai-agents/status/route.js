import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { and, eq, isNull, gt } from "drizzle-orm";

import { db } from "../../../../db/index.js";
import { users, sessions } from "../../../../db/schema.js";
import { canOperateAIAgents } from "../../../../modules/ai-agents/core/feature-access.js";

import {
  getOrchestratorStatus,
} from "../../../../modules/ai-agents/core/orchestrator.js";

export const runtime = "nodejs";

const COOKIE_NAME = "eduverse_session";

async function authenticateUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const secret = process.env.AUTH_SECRET;

  if (!token || !secret || secret.length < 32) {
    return { error: "Avval tizimga kiring.", status: 401 };
  }

  let payload;

  try {
    const result = await jwtVerify(
      token,
      new TextEncoder().encode(secret),
      { algorithms: ["HS256"] }
    );

    payload = result.payload;
  } catch {
    return { error: "Sessiya yaroqsiz.", status: 401 };
  }

  if (
    typeof payload.sub !== "string" ||
    typeof payload.jti !== "string"
  ) {
    return {
      error: "Sessiya ma'lumotlari noto'g'ri.",
      status: 401,
    };
  }

  const [activeSession] = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(
      and(
        eq(sessions.tokenId, payload.jti),
        eq(sessions.userId, payload.sub),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!activeSession) {
    return {
      error: "Sessiya muddati tugagan.",
      status: 401,
    };
  }

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, payload.sub))
    .limit(1);

  if (!user) {
    return {
      error: "Foydalanuvchi topilmadi.",
      status: 401,
    };
  }

  return { user, error: null };
}

export async function GET() {
  try {
    const auth = await authenticateUser();

    if (auth.error) {
      return Response.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    if (!canOperateAIAgents(auth.user.id)) {
      return Response.json(
        { error: "AI agent boshqaruvi administrator allowlist'i bilan cheklangan." },
        { status: 403 }
      );
    }

    const status = await getOrchestratorStatus(auth.user.id);

    return Response.json({
      success: true,
      status,
    });
  } catch (error) {
    console.error("AI Agents STATUS:", error);

    return Response.json(
      { error: "Orchestrator holatini olishda xatolik." },
      { status: 500 }
    );
  }
}