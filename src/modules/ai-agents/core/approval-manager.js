import { db } from "../../../db/index.js";
import {
  aiAgentApprovals,
  aiAgentTasks,
} from "../../../db/schema.js";
import { and, eq, gt, lte, desc, isNull } from "drizzle-orm";

const APPROVAL_ACTIONS = [
  "read",
  "write",
  "create",
  "delete",
  "execute",
];

const APPROVAL_STATUSES = ["approved", "rejected"];

const DEFAULT_EXPIRY_MS = 15 * 60 * 1000;
const MAX_EXPIRY_MS = 24 * 60 * 60 * 1000;

function validateId(value, name) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${name} noto'g'ri.`);
  }
}

function validateText(value, name, maxLength) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > maxLength
  ) {
    throw new Error(`${name} noto'g'ri.`);
  }
}

function validateAction(action) {
  if (!APPROVAL_ACTIONS.includes(action)) {
    throw new Error("Tasdiqlash amali ruxsat etilmagan.");
  }
}

function validateExpiry(expiryMs) {
  if (
    !Number.isSafeInteger(expiryMs) ||
    expiryMs < 60_000 ||
    expiryMs > MAX_EXPIRY_MS
  ) {
    throw new Error("Tasdiqlash muddati noto'g'ri.");
  }
}

// Vazifa egasiga bog'langan tasdiqlash yaratish.
export async function createApproval({
  taskId,
  userId,
  agent,
  action,
  target,
  reason,
  expiresInMs = DEFAULT_EXPIRY_MS,
}) {
  validateId(taskId, "Task ID");
  validateId(userId, "User ID");
  validateText(agent, "Agent", 64);
  validateAction(action);
  validateText(target, "Target", 1000);
  validateText(reason, "Reason", 2000);
  validateExpiry(expiresInMs);

  const [task] = await db
    .select({ id: aiAgentTasks.id })
    .from(aiAgentTasks)
    .where(
      and(
        eq(aiAgentTasks.id, taskId),
        eq(aiAgentTasks.userId, userId)
      )
    )
    .limit(1);

  if (!task) {
    throw new Error("Vazifa topilmadi yoki foydalanuvchiga tegishli emas.");
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + expiresInMs);

  const [approval] = await db
    .insert(aiAgentApprovals)
    .values({
      taskId,
      userId,
      agent: agent.trim(),
      action,
      target: target.trim(),
      reason: reason.trim(),
      status: "pending",
      expiresAt,
    })
    .returning();

  return approval;
}

// Faqat foydalanuvchining muddati o'tmagan tasdiqlashlari.
export async function listPendingApprovals(userId) {
  validateId(userId, "User ID");

  const now = new Date();

  // Muddati o'tgan pending yozuvlarni expired holatiga o'tkazish.
  await db
    .update(aiAgentApprovals)
    .set({
      status: "expired",
      resolvedAt: now,
    })
    .where(
      and(
        eq(aiAgentApprovals.userId, userId),
        eq(aiAgentApprovals.status, "pending"),
        lte(aiAgentApprovals.expiresAt, now)
      )
    );

  return db
    .select()
    .from(aiAgentApprovals)
    .where(
      and(
        eq(aiAgentApprovals.userId, userId),
        eq(aiAgentApprovals.status, "pending"),
        gt(aiAgentApprovals.expiresAt, now)
      )
    )
    .orderBy(desc(aiAgentApprovals.createdAt));
}

// Tasdiqlash yoki rad etish.
// Bir approval faqat bir marta hal qilinishi mumkin.
export async function resolveApproval({
  approvalId,
  userId,
  decision,
}) {
  validateId(approvalId, "Approval ID");
  validateId(userId, "User ID");

  if (!APPROVAL_STATUSES.includes(decision)) {
    throw new Error("Tasdiqlash qarori noto'g'ri.");
  }

  const now = new Date();

  const [resolved] = await db
    .update(aiAgentApprovals)
    .set({
      status: decision,
      resolvedAt: now,
      resolvedBy: userId,
    })
    .where(
      and(
        eq(aiAgentApprovals.id, approvalId),
        eq(aiAgentApprovals.userId, userId),
        eq(aiAgentApprovals.status, "pending"),
        gt(aiAgentApprovals.expiresAt, now)
      )
    )
    .returning();

  if (resolved) {
    return resolved;
  }

  // Muddati o'tgan bo'lsa, pending holatida qoldirmaslik.
  await db
    .update(aiAgentApprovals)
    .set({
      status: "expired",
      resolvedAt: now,
    })
    .where(
      and(
        eq(aiAgentApprovals.id, approvalId),
        eq(aiAgentApprovals.userId, userId),
        eq(aiAgentApprovals.status, "pending"),
        lte(aiAgentApprovals.expiresAt, now)
      )
    );

  const [existing] = await db
    .select()
    .from(aiAgentApprovals)
    .where(
      and(
        eq(aiAgentApprovals.id, approvalId),
        eq(aiAgentApprovals.userId, userId)
      )
    )
    .limit(1);

  if (!existing) {
    throw new Error("Tasdiqlash yozuvi topilmadi.");
  }

  if (existing.status === "expired") {
    throw new Error("Tasdiqlash muddati tugagan.");
  }

  throw new Error("Bu tasdiqlash avval hal qilingan.");
}


// Tasdiqlangan ruxsatni faqat bir marta ishlatish.
// Barcha shartlar bitta atomik UPDATE ichida tekshiriladi.
export async function consumeApprovedApproval({
  approvalId,
  taskId,
  userId,
  agent,
  action,
  target,
}) {
  validateId(approvalId, "Approval ID");
  validateId(taskId, "Task ID");
  validateId(userId, "User ID");
  validateText(agent, "Agent", 64);
  validateAction(action);
  validateText(target, "Target", 1000);

  const now = new Date();

  const [consumed] = await db
    .update(aiAgentApprovals)
    .set({
      usedAt: now,
    })
    .where(
      and(
        eq(aiAgentApprovals.id, approvalId),
        eq(aiAgentApprovals.taskId, taskId),
        eq(aiAgentApprovals.userId, userId),
        eq(aiAgentApprovals.agent, agent.trim()),
        eq(aiAgentApprovals.action, action),
        eq(aiAgentApprovals.target, target.trim()),
        eq(aiAgentApprovals.status, "approved"),
        gt(aiAgentApprovals.expiresAt, now),
        isNull(aiAgentApprovals.usedAt)
      )
    )
    .returning();

  if (!consumed) {
    throw new Error(
      "Tasdiqlash mavjud emas, muddati tugagan yoki avval ishlatilgan."
    );
  }

  return {
    success: true,
    approvalId: consumed.id,
    usedAt: consumed.usedAt,
  };
}