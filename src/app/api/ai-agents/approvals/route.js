import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { and, eq, isNull, gt } from "drizzle-orm";

import { db } from "../../../../db/index.js";
import { users, sessions } from "../../../../db/schema.js";
import { canOperateAIAgents } from "../../../../modules/ai-agents/core/feature-access.js";

import {
  approveTask,
  rejectTask,
} from "../../../../modules/ai-agents/core/orchestrator.js";

export const runtime = "nodejs";
export const maxDuration = 60;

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

export async function POST(request) {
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

    let body;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "JSON ma'lumot noto'g'ri." },
        { status: 400 }
      );
    }

    const { taskId, decision, context = "" } = body ?? {};

    if (
      typeof taskId !== "string" ||
      !taskId.trim() ||
      taskId.length > 100
    ) {
      return Response.json(
        { error: "Vazifa ID noto'g'ri." },
        { status: 400 }
      );
    }

    if (!["approve", "reject"].includes(decision)) {
      return Response.json(
        { error: "Qaror approve yoki reject bo'lishi kerak." },
        { status: 400 }
      );
    }

    if (
      typeof context !== "string" ||
      context.length > 5000
    ) {
      return Response.json(
        { error: "Kontekst noto'g'ri." },
        { status: 400 }
      );
    }

    const result =
      decision === "approve"
        ? await approveTask(taskId.trim(), {
            userId: auth.user.id,
            context,
            signal: request.signal,
          })
        : await rejectTask(taskId.trim(), {
            userId: auth.user.id,
          });

    return Response.json({
      success: result.success,
      result,
    });
  } catch (error) {
    console.error("AI Agents approval POST:", error);

    return Response.json(
      {
        error:
          error.message ||
          "Tasdiqlash amalini bajarishda xatolik yuz berdi.",
      },
      { status: 400 }
    );
  }
}