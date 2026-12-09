import { randomUUID } from "node:crypto";

const approvals = new Map();

const CONFIG = Object.freeze({
  expirationMs: 15 * 60 * 1000,
  maxApprovals: 5000,
  defaultListLimit: 100,
  maxListLimit: 500,
  maxTaskIdLength: 128,
  maxAgentLength: 64,
  maxActionLength: 100,
  maxTargetLength: 1000,
  maxReasonLength: 2000,
});

const VALID_STATUSES = new Set([
  "pending",
  "approved",
  "rejected",
  "expired",
]);

const VALID_DECISIONS = new Set(["approved", "rejected"]);

function validateString(value, field, maxLength) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${field} kiritilishi shart.`);
  }

  const normalized = value.trim();

  if (normalized.length > maxLength) {
    throw new Error(`${field} ${maxLength} belgidan oshmasligi kerak.`);
  }

  return normalized;
}

function cloneApproval(approval) {
  return { ...approval };
}

function expireApproval(approval) {
  if (
    approval.status === "pending" &&
    Date.now() >= Date.parse(approval.expiresAt)
  ) {
    const expired = {
      ...approval,
      status: "expired",
      resolvedAt: new Date().toISOString(),
      resolvedBy: null,
    };

    approvals.set(approval.id, expired);
    return expired;
  }

  return approval;
}

function cleanupExpiredApprovals() {
  for (const approval of approvals.values()) {
    expireApproval(approval);
  }
}

function ensureCapacity() {
  cleanupExpiredApprovals();

  if (approvals.size < CONFIG.maxApprovals) {
    return;
  }

  // Eski yakunlangan so'rovlarni birinchi bo'lib tozalash.
  const completed = Array.from(approvals.values())
    .filter((item) => item.status !== "pending")
    .sort(
      (a, b) =>
        Date.parse(a.createdAt) - Date.parse(b.createdAt)
    );

  while (
    approvals.size >= CONFIG.maxApprovals &&
    completed.length > 0
  ) {
    const oldest = completed.shift();
    approvals.delete(oldest.id);
  }

  if (approvals.size >= CONFIG.maxApprovals) {
    throw new Error(
      "Tasdiqlash so'rovlari limiti to'lgan. Avval mavjud so'rovlarni ko'rib chiqing."
    );
  }
}

/**
 * Yangi tasdiqlash so'rovini yaratadi.
 */
export function requestApproval({
  taskId,
  agent,
  action,
  target,
  reason,
}) {
  const data = {
    taskId: validateString(
      taskId,
      "Task ID",
      CONFIG.maxTaskIdLength
    ),
    agent: validateString(
      agent,
      "Agent",
      CONFIG.maxAgentLength
    ),
    action: validateString(
      action,
      "Amal",
      CONFIG.maxActionLength
    ),
    target: validateString(
      target,
      "Maqsad",
      CONFIG.maxTargetLength
    ),
    reason: validateString(
      reason,
      "Sabab",
      CONFIG.maxReasonLength
    ),
  };

  ensureCapacity();

  const now = Date.now();

  const approval = {
    id: randomUUID(),
    ...data,
    status: "pending",
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(
      now + CONFIG.expirationMs
    ).toISOString(),
    resolvedAt: null,
    resolvedBy: null,
  };

  approvals.set(approval.id, approval);

  return cloneApproval(approval);
}

/**
 * ID orqali bitta so'rovni qaytaradi.
 */
export function getApproval(approvalId) {
  if (typeof approvalId !== "string" || !approvalId.trim()) {
    return null;
  }

  const approval = approvals.get(approvalId);

  if (!approval) {
    return null;
  }

  return cloneApproval(expireApproval(approval));
}

/**
 * Barcha pending so'rovlarni qaytaradi.
 */
export function listPendingApprovals() {
  cleanupExpiredApprovals();

  return Array.from(approvals.values())
    .filter((item) => item.status === "pending")
    .sort(
      (a, b) =>
        Date.parse(a.createdAt) - Date.parse(b.createdAt)
    )
    .map(cloneApproval);
}

/**
 * So'rovlarni status bo'yicha filtrlash.
 */
export function listApprovals({
  status,
  limit = CONFIG.defaultListLimit,
} = {}) {
  cleanupExpiredApprovals();

  if (status !== undefined && !VALID_STATUSES.has(status)) {
    throw new Error("Noto'g'ri status.");
  }

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > CONFIG.maxListLimit
  ) {
    throw new Error(
      `Limit 1 dan ${CONFIG.maxListLimit} gacha bo'lishi kerak.`
    );
  }

  return Array.from(approvals.values())
    .filter((item) => !status || item.status === status)
    .sort(
      (a, b) =>
        Date.parse(b.createdAt) - Date.parse(a.createdAt)
    )
    .slice(0, limit)
    .map(cloneApproval);
}

/**
 * Foydalanuvchi qarorini qayd etadi.
 *
 * resolvedBy — server autentifikatsiyasidan olingan
 * foydalanuvchi ID bo'lishi kerak.
 */
export function resolveApproval(
  approvalId,
  decision,
  resolvedBy
) {
  if (typeof approvalId !== "string" || !approvalId.trim()) {
    throw new Error("Approval ID noto'g'ri.");
  }

  if (!VALID_DECISIONS.has(decision)) {
    throw new Error("Qaror faqat approved yoki rejected bo'lishi mumkin.");
  }

  const approverId = validateString(
    resolvedBy,
    "Tasdiqlovchi foydalanuvchi ID",
    128
  );

  const approval = approvals.get(approvalId);

  if (!approval) {
    throw new Error("Tasdiqlash so'rovi topilmadi.");
  }

  const current = expireApproval(approval);

  if (current.status === "expired") {
    throw new Error("Tasdiqlash muddati tugagan.");
  }

  if (current.status !== "pending") {
    throw new Error("Bu so'rov allaqachon hal qilingan.");
  }

  const updated = {
    ...current,
    status: decision,
    resolvedAt: new Date().toISOString(),
    resolvedBy: approverId,
  };

  approvals.set(approvalId, updated);

  return cloneApproval(updated);
}

/**
 * Faqat yakunlangan so'rovlarni tozalaydi.
 * Pending so'rovlar o'chirilmaydi.
 */
export function clearResolvedApprovals() {
  cleanupExpiredApprovals();

  let deleted = 0;

  for (const [id, approval] of approvals.entries()) {
    if (approval.status !== "pending") {
      approvals.delete(id);
      deleted++;
    }
  }

  return { success: true, deleted };
}

/**
 * Tasdiqlash tizimi statistikasi.
 */
export function getApprovalStatistics() {
  cleanupExpiredApprovals();

  const result = {
    total: approvals.size,
    pending: 0,
    approved: 0,
    rejected: 0,
    expired: 0,
  };

  for (const approval of approvals.values()) {
    result[approval.status]++;
  }

  return result;
}