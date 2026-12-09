import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import {
  createTask,
  getTask,
  updateTaskStatus,
  deleteTask,
} from "./task-manager.js";

import {
  submitTask,
  getOrchestratorStatus,
} from "./orchestrator.js";

import {
  requestApproval,
  resolveApproval,
  getApproval,
} from "../approvals/approval-manager.js";

// ============================================
// TEST CONFIG
// ============================================

const userId = "0d882bf6-38ac-4ffc-9994-8580d654d41f";
const testPrefix = `AI-AGENT-TEST-${randomUUID()}`;

let taskId = null;

try {
  // ==========================================
  // 1. TASK MANAGER
  // ==========================================

  const task = await createTask({
    userId,
    title: `${testPrefix} Task Manager`,
    description: "Task Manager funksional testi",
  });

  taskId = task.id;

  assert.ok(task.id);
  assert.equal(task.status, "pending");

  const savedTask = await getTask(task.id, userId);

  assert.ok(savedTask);
  assert.equal(savedTask.id, task.id);
  assert.equal(savedTask.title, task.title);

  console.log("PASS: Task Manager yaratish va olish");

  // ==========================================
  // 2. TASK STATUS
  // ==========================================

  const updated = await updateTaskStatus(
    task.id,
    "cancelled",
    userId
  );

  assert.equal(updated.status, "cancelled");

  console.log("PASS: Task status transition");

  // ==========================================
  // 3. IDEMPOTENCY
  // ==========================================

  const idempotencyKey = `${testPrefix}-IDEMPOTENCY`;

  const firstTask = await createTask({
    userId,
    title: `${testPrefix} Idempotency`,
    description: "Birinchi so'rov",
    idempotencyKey,
  });

  const secondTask = await createTask({
    userId,
    title: `${testPrefix} Idempotency`,
    description: "Ikkinchi so'rov",
    idempotencyKey,
  });

  assert.equal(firstTask.id, secondTask.id);

  console.log("PASS: Idempotency");

  // ==========================================
  // 4. ORCHESTRATOR
  // ==========================================

  const orchestratorResult = await submitTask({
    userId,
    title: `${testPrefix} Orchestrator`,
    description: "Orchestrator integratsiya testi",
    agent: "planner",
  });

  assert.equal(orchestratorResult.success, true);
  assert.equal(orchestratorResult.task.agent, "planner");
  assert.equal(orchestratorResult.task.status, "pending");

  const orchestratorTaskId = orchestratorResult.task.id;

  assert.ok(orchestratorTaskId);

  console.log("PASS: Orchestrator submitTask");

  // Noto'g'ri agent tekshiruvi.
  await assert.rejects(
    () =>
      submitTask({
        userId,
        title: `${testPrefix} Invalid Agent`,
        description: "Noto'g'ri agent testi",
        agent: "unknown",
      }),
    /Noma'lum agent/
  );

  console.log("PASS: Noto'g'ri agent bloklandi");

  // ==========================================
  // 5. ORCHESTRATOR STATUS
  // ==========================================

  const status = await getOrchestratorStatus(userId);

  assert.equal(status.status, "ready");
  assert.ok(status.availableAgents.includes("planner"));

  console.log("PASS: Orchestrator status");

  // ==========================================
  // 6. APPROVAL MANAGER
  // ==========================================

  const approval = requestApproval({
    taskId: task.id,
    agent: "developer",
    action: "write",
    target: "src/app/page.js",
    reason: "Test uchun tasdiq",
  });

  assert.ok(approval.id);
  assert.equal(approval.status, "pending");

  const resolved = resolveApproval(
    approval.id,
    "approved",
    userId
  );

  assert.equal(resolved.status, "approved");
  assert.equal(resolved.resolvedBy, userId);

  const savedApproval = getApproval(approval.id);

  assert.equal(savedApproval.status, "approved");

  console.log("PASS: Approval Manager");

  // ==========================================
  // 7. CLEANUP
  // ==========================================

  const deleted = await deleteTask(task.id, userId);

  assert.equal(deleted, false);

  // Task cancelled bo'lgani uchun deleteTask
  // uni o'chirmasligi kerak.

  console.log("PASS: Task protection");

  console.log("\nALL AI AGENT CORE TESTS PASSED");

} catch (error) {
  console.error("\nAI AGENT CORE TEST FAILED:");
  console.error(error);
  process.exitCode = 1;

} finally {
  // Test davomida yaratilgan vazifalarni
  // faqat pending holatda bo'lsa o'chirish mumkin.
  if (taskId) {
    try {
      await deleteTask(taskId, userId);
    } catch (cleanupError) {
      console.error("Cleanup error:", cleanupError.message);
    }
  }
}