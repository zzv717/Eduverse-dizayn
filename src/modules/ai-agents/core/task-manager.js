import { db } from "../../../db/index.js";
import {
  aiAgentTasks,
  aiAgentExecutionLogs,
} from "../../../db/schema.js";
import { eq, and, desc, sql } from "drizzle-orm";

// ============================================
// TASK STATUS
// ============================================

const TASK_STATUSES = [
  "pending",
  "in_progress",
  "waiting_approval",
  "completed",
  "failed",
  "cancelled",
];

// Ruxsat etilgan holat o'tishlari.
const ALLOWED_TRANSITIONS = {
  pending: ["cancelled"],
  in_progress: [
    "waiting_approval",
    "completed",
    "failed",
    "cancelled",
  ],
  waiting_approval: [
    "in_progress",
    "cancelled",
    "failed",
  ],
  completed: [],
  failed: [],
  cancelled: [],
};

// ============================================
// VALIDATION
// ============================================

function validateUserId(userId) {
  if (typeof userId !== "string" || !userId.trim()) {
    throw new Error("Foydalanuvchi ID kiritilishi shart.");
  }
}

function validateTaskId(taskId) {
  if (typeof taskId !== "string" || !taskId.trim()) {
    throw new Error("Vazifa ID noto'g'ri.");
  }
}

function validateJsonData(data, fieldName) {
  if (
    data !== null &&
    (typeof data !== "object" || Array.isArray(data))
  ) {
    throw new Error(`${fieldName} noto'g'ri formatda.`);
  }
}

// ============================================
// CREATE TASK
// ============================================

export async function createTask({
  userId,
  title,
  description,
  agent = "planner",
  idempotencyKey = null,
}) {
  validateUserId(userId);

  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 200
  ) {
    throw new Error("Vazifa nomi noto'g'ri.");
  }

  if (
    typeof description !== "string" ||
    description.length > 5000
  ) {
    throw new Error("Vazifa tavsifi noto'g'ri.");
  }

  if (typeof agent !== "string" || !agent.trim()) {
    throw new Error("Agent nomi noto'g'ri.");
  }

  if (
    idempotencyKey !== null &&
    (
      typeof idempotencyKey !== "string" ||
      !idempotencyKey.trim() ||
      idempotencyKey.length > 128
    )
  ) {
    throw new Error("Idempotency key noto'g'ri.");
  }

  const normalizedKey =
    idempotencyKey === null
      ? null
      : idempotencyKey.trim();

  const values = {
    userId,
    title: title.trim(),
    description: description.trim(),
    agent: agent.trim(),
    idempotencyKey: normalizedKey,
    status: "pending",
  };

  // Idempotency key bo'lmasa, oddiy vazifa yaratamiz.
  if (normalizedKey === null) {
    const [task] = await db
      .insert(aiAgentTasks)
      .values(values)
      .returning();

    if (!task) {
      throw new Error("Vazifani yaratib bo'lmadi.");
    }

    return task;
  }

  // Bir xil foydalanuvchi va key uchun faqat bitta vazifa.
  const [createdTask] = await db
    .insert(aiAgentTasks)
    .values(values)
    .onConflictDoNothing({
      target: [
        aiAgentTasks.userId,
        aiAgentTasks.idempotencyKey,
      ],
    })
    .returning();

  if (createdTask) {
    return createdTask;
  }

  // Takroriy so'rov bo'lsa, mavjud vazifani qaytaramiz.
  const [existingTask] = await db
    .select()
    .from(aiAgentTasks)
    .where(
      and(
        eq(aiAgentTasks.userId, userId),
        eq(aiAgentTasks.idempotencyKey, normalizedKey)
      )
    )
    .limit(1);

  if (!existingTask) {
    throw new Error(
      "Takroriy vazifa topilmadi. Qayta urinib ko'ring."
    );
  }

  return existingTask;
}

// ============================================
// GET TASK
// ============================================

export async function getTask(taskId, userId) {
  validateTaskId(taskId);
  validateUserId(userId);

  const [task] = await db
    .select()
    .from(aiAgentTasks)
    .where(
      and(
        eq(aiAgentTasks.id, taskId),
        eq(aiAgentTasks.userId, userId)
      )
    )
    .limit(1);

  return task ?? null;
}

// ============================================
// LIST TASKS
// ============================================

export async function listTasks(userId) {
  validateUserId(userId);

  return db
    .select()
    .from(aiAgentTasks)
    .where(eq(aiAgentTasks.userId, userId))
    .orderBy(desc(aiAgentTasks.createdAt))
    .limit(50);
}

// ============================================
// CLAIM TASK
// ============================================

// Faqat pending vazifani atomik ravishda ishga olish.
export async function claimTask(taskId, userId) {
  validateTaskId(taskId);
  validateUserId(userId);

  const now = new Date();

  const [task] = await db
    .update(aiAgentTasks)
    .set({
      status: "in_progress",
      executionStartedAt: now,
      executionAttempt: sql`${aiAgentTasks.executionAttempt} + 1`,
      updatedAt: now,
      lastError: null,
    })
    .where(
      and(
        eq(aiAgentTasks.id, taskId),
        eq(aiAgentTasks.userId, userId),
        eq(aiAgentTasks.status, "pending")
      )
    )
    .returning();

  return task ?? null;
}

// ============================================
// UPDATE TASK STATUS
// ============================================

export async function updateTaskStatus(
  taskId,
  status,
  userId
) {
  validateTaskId(taskId);
  validateUserId(userId);

  if (!TASK_STATUSES.includes(status)) {
    throw new Error("Noto'g'ri vazifa holati.");
  }

  const allowedFrom = Object.entries(ALLOWED_TRANSITIONS)
    .filter(([, allowedStatuses]) =>
      allowedStatuses.includes(status)
    )
    .map(([previousStatus]) => previousStatus);

  if (allowedFrom.length === 0) {
    throw new Error(
      "Bu holatga o'tish ruxsat etilmagan."
    );
  }

  const now = new Date();

  const [task] = await db
    .update(aiAgentTasks)
    .set({
      status,
      updatedAt: now,
      ...(status === "completed" ||
      status === "failed" ||
      status === "cancelled"
        ? { completedAt: now }
        : {}),
    })
    .where(
      and(
        eq(aiAgentTasks.id, taskId),
        eq(aiAgentTasks.userId, userId),
        sql`${aiAgentTasks.status} IN (${sql.join(
          allowedFrom.map((item) => sql`${item}`),
          sql`, `
        )})`
      )
    )
    .returning();

  if (!task) {
    throw new Error(
      "Vazifa topilmadi yoki bu holatga o'tish mumkin emas."
    );
  }

  return task;
}

// ============================================
// SAVE TASK PLAN
// ============================================

export async function saveTaskPlan(taskId, userId, plan) {
  validateTaskId(taskId);
  validateUserId(userId);
  validateJsonData(plan, "Plan");

  const [task] = await db
    .update(aiAgentTasks)
    .set({
      plan,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(aiAgentTasks.id, taskId),
        eq(aiAgentTasks.userId, userId),
        eq(aiAgentTasks.status, "in_progress")
      )
    )
    .returning();

  if (!task) {
    throw new Error(
      "Vazifa topilmadi yoki reja saqlash uchun holati mos emas."
    );
  }

  return task;
}

// ============================================
// SAVE TASK RESULT
// ============================================

export async function saveTaskResult(taskId, userId, result) {
  validateTaskId(taskId);
  validateUserId(userId);
  validateJsonData(result, "Result");

  const [task] = await db
    .update(aiAgentTasks)
    .set({
      result,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(aiAgentTasks.id, taskId),
        eq(aiAgentTasks.userId, userId),
        eq(aiAgentTasks.status, "in_progress")
      )
    )
    .returning();

  if (!task) {
    throw new Error(
      "Vazifa topilmadi yoki natija saqlash uchun holati mos emas."
    );
  }

  return task;
}

// ============================================
// SAVE TASK ERROR
// ============================================

export async function saveTaskError(taskId, userId, error) {
  validateTaskId(taskId);
  validateUserId(userId);

  const safeError =
    typeof error === "string"
      ? error.slice(0, 5000)
      : "Noma'lum xatolik.";

  const now = new Date();

  const [task] = await db
    .update(aiAgentTasks)
    .set({
      lastError: safeError,
      status: "failed",
      completedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(aiAgentTasks.id, taskId),
        eq(aiAgentTasks.userId, userId),
        sql`${aiAgentTasks.status} IN ('in_progress', 'waiting_approval')`
      )
    )
    .returning();

  if (!task) {
    throw new Error(
      "Vazifa topilmadi yoki uni xatolik holatiga o'tkazib bo'lmaydi."
    );
  }

  return task;
}

// ============================================
// CREATE EXECUTION LOG
// ============================================

export async function createExecutionLog({
  taskId,
  userId,
  agent,
  level = "info",
  event,
  message,
  details = null,
}) {
  validateTaskId(taskId);
  validateUserId(userId);

  if (typeof agent !== "string" || !agent.trim()) {
    throw new Error("Agent nomi noto'g'ri.");
  }

  if (!["info", "warning", "error"].includes(level)) {
    throw new Error("Log darajasi noto'g'ri.");
  }

  if (
    typeof event !== "string" ||
    !event.trim() ||
    event.length > 120
  ) {
    throw new Error("Log hodisasi noto'g'ri.");
  }

  if (
    typeof message !== "string" ||
    !message.trim() ||
    message.length > 2000
  ) {
    throw new Error("Log xabari noto'g'ri.");
  }

  if (details !== null) {
    validateJsonData(details, "Log details");
  }

  const [log] = await db
    .insert(aiAgentExecutionLogs)
    .values({
      taskId,
      userId,
      agent: agent.trim(),
      level,
      event: event.trim(),
      message: message.trim(),
      details,
    })
    .returning();

  return log;
}

// ============================================
// GET TASK LOGS
// ============================================

export async function getTaskLogs(taskId, userId) {
  validateTaskId(taskId);
  validateUserId(userId);

  return db
    .select()
    .from(aiAgentExecutionLogs)
    .where(
      and(
        eq(aiAgentExecutionLogs.taskId, taskId),
        eq(aiAgentExecutionLogs.userId, userId)
      )
    )
    .orderBy(desc(aiAgentExecutionLogs.createdAt));
}

// ============================================
// DELETE TASK
// ============================================

export async function deleteTask(taskId, userId) {
  validateTaskId(taskId);
  validateUserId(userId);

  const deleted = await db
    .delete(aiAgentTasks)
    .where(
      and(
        eq(aiAgentTasks.id, taskId),
        eq(aiAgentTasks.userId, userId),
        eq(aiAgentTasks.status, "pending")
      )
    )
    .returning({ id: aiAgentTasks.id });

  return deleted.length > 0;
}

// ============================================
// CLAIM APPROVED TASK
// ============================================

// Foydalanuvchi tasdiqlagan vazifani atomik davom ettirish.
export async function claimApprovedTask(taskId, userId) {
  validateTaskId(taskId);
  validateUserId(userId);

  const now = new Date();

  const [task] = await db
    .update(aiAgentTasks)
    .set({
      status: "in_progress",
      executionStartedAt: now,
      executionAttempt: sql`${aiAgentTasks.executionAttempt} + 1`,
      updatedAt: now,
      lastError: null,
    })
    .where(
      and(
        eq(aiAgentTasks.id, taskId),
        eq(aiAgentTasks.userId, userId),
        eq(aiAgentTasks.status, "waiting_approval")
      )
    )
    .returning();

  return task ?? null;
}

// ============================================
// REJECT TASK
// ============================================

// Foydalanuvchi tasdiqlamagan vazifani bekor qilish.
export async function rejectTask(taskId, userId) {
  validateTaskId(taskId);
  validateUserId(userId);

  const now = new Date();

  const [task] = await db
    .update(aiAgentTasks)
    .set({
      status: "cancelled",
      completedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(aiAgentTasks.id, taskId),
        eq(aiAgentTasks.userId, userId),
        eq(aiAgentTasks.status, "waiting_approval")
      )
    )
    .returning();

  return task ?? null;
}