import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { and, eq, isNull, gt } from "drizzle-orm";
import { z } from "zod";
import { canOperateAIAgents } from "../../../../modules/ai-agents/core/feature-access.js";

import { db } from "../../../../db/index.js";
import { users, sessions } from "../../../../db/schema.js";

import {
  submitTask,
  executeTask,
  changeTaskStatus,
} from "../../../../modules/ai-agents/core/orchestrator.js";

import {
  listTasks,
  getTask,
  getTaskLogs,
} from "../../../../modules/ai-agents/core/task-manager.js";

export const runtime = "nodejs";
export const maxDuration = 60;

const COOKIE_NAME = "eduverse_session";

async function authenticateUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const secret = process.env.AUTH_SECRET;

  if (!token || !secret || secret.length < 32) {
    return {
      error: "Avval tizimga kiring.",
      status: 401,
    };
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
    return {
      error: "Sessiya yaroqsiz.",
      status: 401,
    };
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
    .select({
      id: users.id,
      fullName: users.fullName,
      role: users.role,
    })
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

const taskIdSchema = z.string().uuid();

// Faqat autentifikatsiyadan o'tgan foydalanuvchining vazifalarini ko'rsatish.
export async function GET(request) {
  try {
    const auth = await authenticateUser();
    if (auth.error) return Response.json({ error: auth.error }, { status: auth.status });
    if (!canOperateAIAgents(auth.user.id)) {
      return Response.json({ error: "AI agent boshqaruvi administrator allowlist'i bilan cheklangan." }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get("taskId");
    const noStore = { headers: { "Cache-Control": "no-store" } };

    if (taskId) {
      if (!taskIdSchema.safeParse(taskId).success) {
        return Response.json({ error: "Vazifa ID noto'g'ri." }, { status: 400, ...noStore });
      }

      const task = await getTask(taskId, auth.user.id);
      if (!task) return Response.json({ error: "Vazifa topilmadi." }, { status: 404, ...noStore });

      const logs = searchParams.get("includeLogs") === "true"
        ? await getTaskLogs(taskId, auth.user.id)
        : undefined;

      return Response.json({ success: true, task, ...(logs ? { logs } : {}) }, noStore);
    }

    const tasks = await listTasks(auth.user.id);
    return Response.json({ success: true, tasks }, noStore);
  } catch (error) {
    console.error("AI Agents GET:", error);
    return Response.json({ error: "Vazifalarni olishda xatolik yuz berdi." }, { status: 500 });
  }
}

// Avval vazifa persistent navbatga yoziladi; bajarish alohida chaqiriq bilan boshlanadi.
export async function POST(request) {
  try {
    const auth = await authenticateUser();
    if (auth.error) return Response.json({ error: auth.error }, { status: auth.status });
    if (!canOperateAIAgents(auth.user.id)) {
      return Response.json({ error: "AI agent boshqaruvi administrator allowlist'i bilan cheklangan." }, { status: 403 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "JSON ma'lumot noto'g'ri." }, { status: 400 });
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json({ error: "So'rov formati noto'g'ri." }, { status: 400 });
    }

    const action = body.action || "submit";
    const context = body.context ?? "";
    if (typeof context !== "string" || context.length > 5000) {
      return Response.json({ error: "Kontekst noto'g'ri." }, { status: 400 });
    }

    if (action === "submit") {
      const { title, description } = body;
      if (typeof title !== "string" || !title.trim() || title.trim().length > 200) {
        return Response.json({ error: "Vazifa nomi noto'g'ri." }, { status: 400 });
      }
      if (typeof description !== "string" || !description.trim() || description.trim().length > 5000) {
        return Response.json({ error: "Vazifa tavsifi noto'g'ri." }, { status: 400 });
      }

      const submitted = await submitTask({
        userId: auth.user.id,
        title: title.trim(),
        description: description.trim(),
        agent: "planner",
      });

      return Response.json({ success: true, task: submitted.task }, { status: 202, headers: { "Cache-Control": "no-store" } });
    }

    if (action === "run") {
      const taskId = body.taskId;
      if (typeof taskId !== "string" || !taskIdSchema.safeParse(taskId).success) {
        return Response.json({ error: "Vazifa ID noto'g'ri." }, { status: 400 });
      }

      const execution = await executeTask(taskId, {
        userId: auth.user.id,
        context,
        signal: request.signal,
      });
      const task = await getTask(taskId, auth.user.id);

      return Response.json(
        { success: execution.success, execution, task },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    return Response.json({ error: "Amal submit yoki run bo'lishi kerak." }, { status: 400 });
  } catch (error) {
    console.error("AI Agents POST:", error);
    return Response.json({ error: "AI vazifasini bajarishda xatolik yuz berdi." }, { status: 500 });
  }
}

// Pending/waiting task can be cancelled; the orchestrator refuses unsafe status-only
// cancellation of an active execution. The browser can abort its run request instead.
export async function PATCH(request) {
  try {
    const auth = await authenticateUser();
    if (auth.error) return Response.json({ error: auth.error }, { status: auth.status });
    if (!canOperateAIAgents(auth.user.id)) {
      return Response.json({ error: "AI agent boshqaruvi administrator allowlist'i bilan cheklangan." }, { status: 403 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "JSON ma'lumot noto'g'ri." }, { status: 400 });
    }

    if (body?.action !== "cancel" || typeof body.taskId !== "string" || !taskIdSchema.safeParse(body.taskId).success) {
      return Response.json({ error: "Bekor qilish so'rovi noto'g'ri." }, { status: 400 });
    }

    const task = await changeTaskStatus(body.taskId, "cancelled", auth.user.id);
    return Response.json({ success: true, task }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ error: error.message || "Vazifani bekor qilib bo'lmadi." }, { status: 409 });
  }
}
