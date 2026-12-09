import {
  createApproval,
  resolveApproval,
} from "./approval-manager.js";

import {
  applyDeveloperProposal,
} from "../agents/developer.js";

import {
  createTask,
  getTask,
  listTasks,
  claimTask,
  claimApprovedTask,
  rejectTask as rejectWaitingTask,
  updateTaskStatus,
  saveTaskPlan,
  saveTaskResult,
  saveTaskError,
  createExecutionLog,
} from "./task-manager.js";

import { runAgent } from "./agent-runner.js";
import { getAgent, listAgents } from "./agent-registry.js";

const AVAILABLE_AGENTS = [
  "planner",
  "developer",
  "researcher",
  "tester",
  "security",
  "reviewer",
];

const MAX_CONTEXT_LENGTH = 20000;
const MAX_PLAN_TASKS = 20;
const MAX_DEVELOPER_FILES = 20;
const MAX_FILE_SIZE = 64 * 1024;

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

function validateContext(context) {
  if (
    typeof context !== "string" ||
    context.length > MAX_CONTEXT_LENGTH
  ) {
    throw new Error("Vazifa konteksti noto'g'ri yoki juda katta.");
  }
}

function validateSignal(signal) {
  if (signal !== undefined && !(signal instanceof AbortSignal)) {
    throw new Error("Vazifa signal parametri noto'g'ri.");
  }
}

function validatePlan(plan) {
  if (
    !plan ||
    typeof plan !== "object" ||
    Array.isArray(plan) ||
    !Array.isArray(plan.tasks) ||
    plan.tasks.length === 0 ||
    plan.tasks.length > MAX_PLAN_TASKS ||
    typeof plan.needsUserApproval !== "boolean"
  ) {
    throw new Error("Planner bo'sh yoki noto'g'ri reja qaytardi.");
  }

  const ids = new Set();

  for (const task of plan.tasks) {
    if (
      !task ||
      typeof task !== "object" ||
      Array.isArray(task) ||
      !Number.isSafeInteger(task.id) ||
      task.id <= 0 ||
      ids.has(task.id) ||
      !AVAILABLE_AGENTS.includes(task.agent) ||
      !getAgent(task.agent) ||
      typeof task.title !== "string" ||
      !task.title.trim() ||
      task.title.length > 200 ||
      typeof task.description !== "string" ||
      !task.description.trim() ||
      task.description.length > 5000 ||
      !Array.isArray(task.dependsOn) ||
      typeof task.requiresApproval !== "boolean"
    ) {
      throw new Error("Planner rejasida noto'g'ri vazifa mavjud.");
    }

    ids.add(task.id);
  }

  for (const task of plan.tasks) {
    const dependencies = new Set();

    for (const dependencyId of task.dependsOn) {
      if (
        !Number.isSafeInteger(dependencyId) ||
        !ids.has(dependencyId) ||
        dependencyId === task.id ||
        dependencies.has(dependencyId)
      ) {
        throw new Error(
          "Planner vazifalarining bog'liqligi noto'g'ri."
        );
      }

      dependencies.add(dependencyId);
    }
  }

  const visited = new Set();
  const visiting = new Set();

  function visit(taskId) {
    if (visiting.has(taskId)) {
      throw new Error(
        "Planner rejasida siklik bog'liqlik mavjud."
      );
    }

    if (visited.has(taskId)) return;

    visiting.add(taskId);

    const current = plan.tasks.find(
      (item) => item.id === taskId
    );

    for (const dependencyId of current.dependsOn) {
      visit(dependencyId);
    }

    visiting.delete(taskId);
    visited.add(taskId);
  }

  for (const task of plan.tasks) {
    visit(task.id);
  }

  return plan;
}

function validateSavedProgress(plan, result) {
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error("Saqlangan vazifa natijasi noto'g'ri.");
  }

  if (
    result.savedContext !== undefined &&
    (
      typeof result.savedContext !== "string" ||
      result.savedContext.length > MAX_CONTEXT_LENGTH
    )
  ) {
    throw new Error("Saqlangan vazifa konteksti noto'g'ri.");
  }

  if (
    result.planApproved !== undefined &&
    typeof result.planApproved !== "boolean"
  ) {
    throw new Error("Reja tasdiqlash holati noto'g'ri.");
  }

  if (
    result.pendingApproval !== undefined &&
    typeof result.pendingApproval !== "boolean"
  ) {
    throw new Error("Kutilayotgan tasdiq holati noto'g'ri.");
  }

  const executedTasks = Array.isArray(result.executedTasks)
    ? result.executedTasks
    : [];

  const completedTaskIds = Array.isArray(result.completedTaskIds)
    ? result.completedTaskIds
    : executedTasks.map((item) => item?.taskId);

  const approvedTaskIds = Array.isArray(result.approvedTaskIds)
    ? result.approvedTaskIds
    : [];

  const planIds = new Set(plan.tasks.map((item) => item.id));
  const completedIds = new Set();

  for (const id of completedTaskIds) {
    if (
      !Number.isSafeInteger(id) ||
      !planIds.has(id) ||
      completedIds.has(id)
    ) {
      throw new Error(
        "Saqlangan bajarilgan vazifalar ro'yxati noto'g'ri."
      );
    }

    completedIds.add(id);
  }

  const executedIds = new Set();

  for (const item of executedTasks) {
    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item) ||
      !Number.isSafeInteger(item.taskId) ||
      !planIds.has(item.taskId) ||
      executedIds.has(item.taskId) ||
      !completedIds.has(item.taskId)
    ) {
      throw new Error("Saqlangan agent natijasi noto'g'ri.");
    }

    const planTask = plan.tasks.find(
      (task) => task.id === item.taskId
    );

    if (item.agent !== planTask.agent) {
      throw new Error("Agent natijasi reja bilan mos kelmaydi.");
    }

    executedIds.add(item.taskId);
  }

  if (executedIds.size !== completedIds.size) {
    throw new Error(
      "Bajarilgan vazifalar natijalari to'liq emas."
    );
  }

  for (const taskId of completedIds) {
    const planTask = plan.tasks.find(
      (item) => item.id === taskId
    );

    if (
      !planTask.dependsOn.every(
        (dependencyId) => completedIds.has(dependencyId)
      )
    ) {
      throw new Error(
        "Bajarilgan vazifaning bog'liqliklari to'liq emas."
      );
    }
  }

  const approvedIds = new Set();

  for (const id of approvedTaskIds) {
    const planTask = plan.tasks.find(
      (item) => item.id === id
    );

    if (
      !planTask ||
      !planTask.requiresApproval ||
      approvedIds.has(id)
    ) {
      throw new Error(
        "Tasdiqlangan vazifalar ro'yxati noto'g'ri."
      );
    }

    approvedIds.add(id);
  }

  const planApproved = result.planApproved === true;
  const pendingApproval = result.pendingApproval === true;

  if (planApproved && !plan.needsUserApproval) {
    throw new Error(
      "Tasdiqlash talab qilinmagan reja tasdiqlangan deb belgilangan."
    );
  }

  let pendingTask = null;

  if (
    result.pendingTask !== null &&
    result.pendingTask !== undefined
  ) {
    const candidate = result.pendingTask;

    if (
      !candidate ||
      typeof candidate !== "object" ||
      Array.isArray(candidate) ||
      !Number.isSafeInteger(candidate.id)
    ) {
      throw new Error("Kutilayotgan tasdiq vazifasi noto'g'ri.");
    }

    pendingTask = plan.tasks.find(
      (item) => item.id === candidate.id
    );

    if (
      !pendingTask ||
      completedIds.has(pendingTask.id) ||
      !pendingTask.requiresApproval ||
      approvedIds.has(pendingTask.id) ||
      candidate.agent !== pendingTask.agent ||
      candidate.title !== pendingTask.title ||
      candidate.description !== pendingTask.description ||
      candidate.requiresApproval !== pendingTask.requiresApproval ||
      !Array.isArray(candidate.dependsOn) ||
      candidate.dependsOn.length !== pendingTask.dependsOn.length ||
      candidate.dependsOn.some(
        (id, index) => id !== pendingTask.dependsOn[index]
      )
    ) {
      throw new Error(
        "Kutilayotgan tasdiq vazifasi reja bilan mos kelmaydi."
      );
    }
  }

  if (pendingTask && !pendingApproval) {
    throw new Error(
      "Kutilayotgan vazifa tasdiq holati bilan mos emas."
    );
  }

  if (
    pendingApproval &&
    !pendingTask &&
    (!plan.needsUserApproval || planApproved)
  ) {
    throw new Error(
      "Kutilayotgan reja tasdig'i holati noto'g'ri."
    );
  }

  return {
    executedTasks,
    completedIds,
    approvedIds,
    planApproved,
    pendingApproval,
    pendingTask,
    savedContext: result.savedContext ?? "",
  };
}

function getReadyTask(planTask, completedIds) {
  return planTask.dependsOn.every(
    (id) => completedIds.has(id)
  );
}

function createAgentContext({
  task,
  previousResults,
  context,
}) {
  const payload = {
    originalTask: {
      title: task.title,
      description: task.description,
    },
    previousResults: [...previousResults],
    additionalContext: context,
  };

  let serialized = JSON.stringify(payload);

  if (serialized.length <= MAX_CONTEXT_LENGTH) {
    return serialized;
  }

  while (
    payload.previousResults.length > 0 &&
    serialized.length > MAX_CONTEXT_LENGTH
  ) {
    payload.previousResults.shift();
    serialized = JSON.stringify(payload);
  }

  if (serialized.length <= MAX_CONTEXT_LENGTH) {
    return serialized;
  }

  payload.additionalContext = "";
  serialized = JSON.stringify(payload);

  if (serialized.length > MAX_CONTEXT_LENGTH) {
    throw new Error(
      "Agent kontekstining asosiy qismi belgilangan limitdan katta."
    );
  }

  let left = 0;
  let right = context.length;

  while (left < right) {
    const middle = Math.ceil((left + right) / 2);

    payload.additionalContext = context.slice(0, middle);

    if (JSON.stringify(payload).length <= MAX_CONTEXT_LENGTH) {
      left = middle;
    } else {
      right = middle - 1;
    }
  }

  payload.additionalContext = context.slice(0, left);
  serialized = JSON.stringify(payload);

  if (serialized.length > MAX_CONTEXT_LENGTH) {
    throw new Error(
      "Agent kontekstini xavfsiz chegaralab bo'lmadi."
    );
  }

  return serialized;
}

async function writeLog({
  taskId,
  userId,
  agent,
  level = "info",
  event,
  message,
  details = null,
}) {
  try {
    await createExecutionLog({
      taskId,
      userId,
      agent,
      level,
      event,
      message,
      details,
    });
  } catch (error) {
    console.error(
      "AI execution log yozilmadi:",
      error.message
    );
  }
}

// Developer fayllari uchun ruxsat etilgan yo'llarni tekshirish.
function validateAutonomousFilePath(filePath) {
  if (typeof filePath !== "string" || !filePath.trim()) {
    throw new Error("Developer fayl yo'li noto'g'ri.");
  }

  const normalized = filePath.replace(/\\/g, "/");
  const parts = normalized.split("/");

  if (
    normalized.startsWith("/") ||
    /^[a-z]:/i.test(normalized) ||
    parts.some(
      (part) => !part || part === "." || part === ".."
    )
  ) {
    throw new Error("Xavfli fayl yo'li bloklandi.");
  }

  const allowed =
    normalized.startsWith("src/app/") ||
    normalized.startsWith("src/components/") ||
    normalized.startsWith("src/modules/");

  if (!allowed) {
    throw new Error(
      "Developer ushbu papkaga avtomatik yozolmaydi."
    );
  }

  if (
    normalized.startsWith("src/modules/ai-agents/") ||
    normalized.startsWith("src/db/")
  ) {
    throw new Error("Himoyalangan papkaga yozish taqiqlangan.");
  }

  const protectedNames = [
    /^\.env(?:$|\.)/i,
    /^\.npmrc$/i,
    /^\.netrc$/i,
    /^credentials(?:\.|$)/i,
    /^secrets?(?:\.|$)/i,
    /\.(?:pem|key|p12|pfx)$/i,
  ];

  if (
    parts.some((part) =>
      protectedNames.some((pattern) => pattern.test(part))
    )
  ) {
    throw new Error("Maxfiy faylga yozish bloklandi.");
  }

  const extension = filePath
    .slice(filePath.lastIndexOf("."))
    .toLowerCase();

  const allowedExtensions = [
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
    ".css",
    ".scss",
    ".md",
    ".mdx",
    ".html",
    ".txt",
    ".svg",
  ];

  if (!allowedExtensions.includes(extension)) {
    throw new Error(
      "Bu fayl turiga avtomatik yozish taqiqlangan."
    );
  }

  return normalized;
}

// Developer taklifini tasdiqlash va loyihaga qo'llash.
async function writeAutonomousDeveloperProposal({
  proposal,
  taskId,
  userId,
}) {
  if (
    !proposal ||
    !Array.isArray(proposal.files) ||
    proposal.files.length === 0 ||
    proposal.files.length > MAX_DEVELOPER_FILES
  ) {
    throw new Error("Developer fayl takliflari noto'g'ri.");
  }

  const seenPaths = new Set();

  // Avval barcha fayllarni tekshiramiz.
  const validatedFiles = proposal.files.map((file) => {
    const normalizedPath = validateAutonomousFilePath(file.path);

    if (seenPaths.has(normalizedPath)) {
      throw new Error("Bir fayl takroran taklif qilindi.");
    }

    seenPaths.add(normalizedPath);

    if (!["create", "update"].includes(file.action)) {
      throw new Error("Ruxsat etilmagan fayl amali.");
    }

    if (
      typeof file.content !== "string" ||
      Buffer.byteLength(file.content, "utf8") > MAX_FILE_SIZE
    ) {
      throw new Error("Fayl kontenti noto'g'ri yoki juda katta.");
    }

    return {
      ...file,
      normalizedPath,
    };
  });

  const approvalIdsByPath = {};

  for (const file of validatedFiles) {
    const approval = await createApproval({
      taskId,
      userId,
      agent: "developer",
      action: file.action === "create" ? "create" : "write",
      target: file.normalizedPath,
      reason: "Foydalanuvchi tasdiqlagan Developer vazifasi.",
    });

    const approvalId =
      approval?.id ?? approval?.approval?.id;

    if (typeof approvalId !== "string" || !approvalId) {
      throw new Error(
        "Developer uchun approval ID yaratilmadi."
      );
    }

    const resolved = await resolveApproval({
      approvalId,
      userId,
      decision: "approved",
    });

    if (resolved === false || resolved?.success === false) {
      throw new Error(
        "Developer fayl yozish tasdig'ini ololmadi."
      );
    }

    approvalIdsByPath[file.path] = approvalId;
  }

  return applyDeveloperProposal(proposal, {
    taskId,
    userId,
    approvalIdsByPath,
  });
}

async function failTask(taskId, userId) {
  const message = "AI agent vazifani bajarishda xatoga uchradi.";

  const currentTask = await getTask(taskId, userId).catch(
    () => null
  );

  const executedTasks = Array.isArray(
    currentTask?.result?.executedTasks
  )
    ? currentTask.result.executedTasks
    : [];

  try {
    await saveTaskError(taskId, userId, message);
  } catch (error) {
    console.error(
      "Vazifa xatosini saqlashda muammo:",
      error.message
    );
  }

  await writeLog({
    taskId,
    userId,
    agent: "orchestrator",
    level: "error",
    event: "task_failed",
    message,
  });

  return {
    success: false,
    status: "failed",
    taskId,
    error: message,
    executedTasks,
  };
}

async function cancelRunningTask(taskId, userId) {
  const message = "Vazifa foydalanuvchi tomonidan bekor qilindi.";

  const currentTask = await getTask(taskId, userId).catch(
    () => null
  );

  const executedTasks = Array.isArray(
    currentTask?.result?.executedTasks
  )
    ? currentTask.result.executedTasks
    : [];

  try {
    await updateTaskStatus(taskId, "cancelled", userId);
  } catch (error) {
    console.error(
      "Vazifani bekor qilishda xato:",
      error.message
    );
  }

  await writeLog({
    taskId,
    userId,
    agent: "orchestrator",
    level: "warning",
    event: "task_cancelled",
    message,
  });

  return {
    success: false,
    status: "cancelled",
    taskId,
    error: message,
    executedTasks,
  };
}

async function saveProgress({
  taskId,
  userId,
  executedTasks,
  completedIds,
  approvedIds,
  planApproved,
  savedContext = "",
  pendingTask = null,
  pendingApproval = false,
}) {
  return saveTaskResult(taskId, userId, {
    executedTasks,
    completedTaskIds: [...completedIds],
    approvedTaskIds: [...approvedIds],
    planApproved,
    pendingApproval,
    pendingTask,
    savedContext,
  });
}

async function runSavedPlan({
  task,
  plan,
  savedResult,
  context = "",
  signal,
}) {
  validateContext(context);
  validateSignal(signal);
  validatePlan(plan);

  const taskId = task.id;
  const userId = task.userId;

  const progress = validateSavedProgress(plan, savedResult);

  const {
    executedTasks,
    completedIds,
    approvedIds,
  } = progress;

  const planApproved = progress.planApproved;
  const savedContext = progress.savedContext || context;

  validateContext(savedContext);

  if (plan.needsUserApproval && !planApproved) {
    await saveProgress({
      taskId,
      userId,
      executedTasks,
      completedIds,
      approvedIds,
      planApproved: false,
      savedContext,
      pendingApproval: true,
    });

    await updateTaskStatus(
      taskId,
      "waiting_approval",
      userId
    );

    return {
      success: true,
      status: "waiting_approval",
      taskId,
      plan,
      executedTasks,
      message: "Reja foydalanuvchi tasdig'ini kutmoqda.",
    };
  }

  const remainingTasks = plan.tasks.filter(
    (item) => !completedIds.has(item.id)
  );

  while (remainingTasks.length > 0) {
    if (signal?.aborted) {
      throw new Error("TASK_ABORTED");
    }

    const nextIndex = remainingTasks.findIndex(
      (item) => getReadyTask(item, completedIds)
    );

    if (nextIndex === -1) {
      throw new Error(
        "Vazifalar ketma-ketligini aniqlab bo'lmadi."
      );
    }

    const currentTask = remainingTasks[nextIndex];

    if (
      currentTask.requiresApproval &&
      !approvedIds.has(currentTask.id)
    ) {
      await saveProgress({
        taskId,
        userId,
        executedTasks,
        completedIds,
        approvedIds,
        planApproved,
        savedContext,
        pendingTask: currentTask,
        pendingApproval: true,
      });

      await updateTaskStatus(
        taskId,
        "waiting_approval",
        userId
      );

      await writeLog({
        taskId,
        userId,
        agent: currentTask.agent,
        level: "warning",
        event: "agent_approval_required",
        message: "Agent vazifasi foydalanuvchi tasdig'ini kutmoqda.",
        details: {
          planTaskId: currentTask.id,
        },
      });

      return {
        success: true,
        status: "waiting_approval",
        taskId,
        plan,
        executedTasks,
        pendingTask: currentTask,
        message: "Keyingi vazifa tasdiq kutmoqda.",
      };
    }

    const previousResults = executedTasks.map((item) => ({
      taskId: item.taskId,
      agent: item.agent,
      title: item.title,
      result: item.result,
    }));

    const agentContext = createAgentContext({
      task,
      previousResults,
      context: savedContext,
    });

    await writeLog({
      taskId,
      userId,
      agent: currentTask.agent,
      event: "agent_started",
      message: `${currentTask.agent} agenti ishga tushdi.`,
      details: {
        planTaskId: currentTask.id,
        title: currentTask.title,
      },
    });

    const agentResult = await runAgent({
      agentId: currentTask.agent,
      task: `${currentTask.title}\n\n${currentTask.description}`,
      context: agentContext,
      signal,
    });

    if (!agentResult.success) {
      if (
        signal?.aborted ||
        agentResult.error === "Agent vazifasi bekor qilindi."
      ) {
        throw new Error("TASK_ABORTED");
      }

      throw new Error(
        `${currentTask.agent} agenti vazifani bajara olmadi.`
      );
    }

    let savedAgentResult = agentResult.result;

    // Developer faqat foydalanuvchi tasdiqlagan vazifada fayl yozadi.
    if (currentTask.agent === "developer") {
      if (
        !currentTask.requiresApproval ||
        !approvedIds.has(currentTask.id)
      ) {
        throw new Error(
          "Developer fayl yozishi uchun alohida foydalanuvchi tasdig'i kerak."
        );
      }

      const writeResult = await writeAutonomousDeveloperProposal({
        proposal: agentResult.result,
        taskId,
        userId,
      });

      if (!writeResult.success) {
        throw new Error(
          "Developer fayllarni loyihaga yozolmadi."
        );
      }

      savedAgentResult = {
        summary: agentResult.result.summary,
        files: writeResult.results,
        dependencies: agentResult.result.dependencies,
        risks: agentResult.result.risks,
        notes: agentResult.result.notes,
        model: agentResult.result.model,
      };

      await writeLog({
        taskId,
        userId,
        agent: "developer",
        event: "developer_files_written",
        message: "Developer fayllarni loyihaga yozdi.",
        details: {
          files: writeResult.results.map(
            (item) => item.path
          ),
        },
      });
    }

    const completedResult = {
      taskId: currentTask.id,
      agent: currentTask.agent,
      title: currentTask.title,
      result: savedAgentResult,
      durationMs: agentResult.durationMs,
    };

    executedTasks.push(completedResult);
    completedIds.add(currentTask.id);
    remainingTasks.splice(nextIndex, 1);

    await saveProgress({
      taskId,
      userId,
      executedTasks,
      completedIds,
      approvedIds,
      planApproved,
      savedContext,
    });

    await writeLog({
      taskId,
      userId,
      agent: currentTask.agent,
      event: "agent_completed",
      message: `${currentTask.agent} agenti vazifani yakunladi.`,
      details: {
        planTaskId: currentTask.id,
        durationMs: agentResult.durationMs,
      },
    });
  }

  await saveProgress({
    taskId,
    userId,
    executedTasks,
    completedIds,
    approvedIds,
    planApproved,
    savedContext,
  });

  await updateTaskStatus(
    taskId,
    "completed",
    userId
  );

  await writeLog({
    taskId,
    userId,
    agent: "orchestrator",
    event: "task_completed",
    message: "Orchestrator vazifani muvaffaqiyatli yakunladi.",
    details: {
      completedTaskCount: executedTasks.length,
    },
  });

  return {
    success: true,
    status: "completed",
    taskId,
    plan,
    executedTasks,
    message: "Orchestrator vazifani muvaffaqiyatli yakunladi.",
  };
}

export async function submitTask({
  userId,
  title,
  description,
  agent = "planner",
  idempotencyKey = null,
}) {
  validateUserId(userId);

  if (!AVAILABLE_AGENTS.includes(agent)) {
    throw new Error(`Noma'lum agent: ${agent}`);
  }

  const task = await createTask({
    userId,
    title,
    description,
    agent,
    idempotencyKey,
  });

  return {
    success: true,
    message: "Vazifa Orchestrator tomonidan qabul qilindi.",
    task,
  };
}

export async function executeTask(
  taskId,
  { userId, context = "", signal } = {}
) {
  validateTaskId(taskId);
  validateUserId(userId);
  validateContext(context);
  validateSignal(signal);

  if (signal?.aborted) {
    return {
      success: false,
      status: "cancelled",
      taskId,
      error: "Vazifa boshlanishidan oldin bekor qilindi.",
    };
  }

  const existingTask = await getTask(taskId, userId);

  if (!existingTask) {
    throw new Error("Vazifa topilmadi.");
  }

  if (existingTask.status !== "pending") {
    throw new Error(
      `Vazifani bajarib bo'lmaydi. Joriy holat: ${existingTask.status}`
    );
  }

  const claimedTask = await claimTask(taskId, userId);

  if (!claimedTask) {
    const latestTask = await getTask(taskId, userId);

    return {
      success: false,
      taskId,
      status: latestTask?.status ?? "unknown",
      error: "Vazifa boshqa jarayon tomonidan ishga olingan.",
    };
  }

  try {
    await writeLog({
      taskId,
      userId,
      agent: "orchestrator",
      event: "task_started",
      message: "Orchestrator vazifani bajarishni boshladi.",
      details: {
        executionAttempt: claimedTask.executionAttempt,
      },
    });

    const plannerResult = await runAgent({
      agentId: "planner",
      task: `${claimedTask.title}\n\n${claimedTask.description}`,
      context,
      signal,
    });

    if (!plannerResult.success) {
      if (
        signal?.aborted ||
        plannerResult.error === "Agent vazifasi bekor qilindi."
      ) {
        throw new Error("TASK_ABORTED");
      }

      throw new Error("Planner agent vazifani bajara olmadi.");
    }

    const plan = validatePlan(plannerResult.result);

    await saveTaskPlan(taskId, userId, plan);

    const initialResult = {
      executedTasks: [],
      completedTaskIds: [],
      approvedTaskIds: [],
      planApproved: false,
      pendingApproval: false,
      pendingTask: null,
      savedContext: context,
    };

    await saveTaskResult(taskId, userId, initialResult);

    await writeLog({
      taskId,
      userId,
      agent: "planner",
      event: "plan_created",
      message: "Planner bajarilish rejasini yaratdi.",
      details: {
        taskCount: plan.tasks.length,
        model: plannerResult.result.model,
      },
    });

    return await runSavedPlan({
      task: claimedTask,
      plan,
      savedResult: initialResult,
      context,
      signal,
    });
  } catch (error) {
    console.error("Orchestrator xatosi:", error.message);

    if (error.message === "TASK_ABORTED" || signal?.aborted) {
      return cancelRunningTask(taskId, userId);
    }

    return failTask(taskId, userId);
  }
}

export async function approveTask(
  taskId,
  { userId, context = "", signal } = {}
) {
  validateTaskId(taskId);
  validateUserId(userId);
  validateContext(context);
  validateSignal(signal);

  if (signal?.aborted) {
    return {
      success: false,
      status: "cancelled",
      taskId,
      error: "Davom ettirish boshlanishidan oldin bekor qilindi.",
    };
  }

  const task = await getTask(taskId, userId);

  if (!task) {
    throw new Error("Vazifa topilmadi.");
  }

  if (task.status !== "waiting_approval") {
    throw new Error("Vazifa tasdiqlashni kutmayapti.");
  }

  if (!task.plan || !task.result) {
    throw new Error(
      "Tasdiqlash uchun saqlangan reja yoki natija topilmadi."
    );
  }

  const plan = validatePlan(task.plan);
  const progress = validateSavedProgress(plan, task.result);

  if (!progress.pendingApproval) {
    throw new Error("Vazifada kutilayotgan tasdiq mavjud emas.");
  }

  const approvedIds = new Set(progress.approvedIds);
  let planApproved = progress.planApproved;

  if (progress.pendingTask) {
    const pendingTask = progress.pendingTask;

    if (!getReadyTask(pendingTask, progress.completedIds)) {
      throw new Error(
        "Tasdiqlanayotgan vazifaning bog'liqliklari bajarilmagan."
      );
    }

    approvedIds.add(pendingTask.id);
  } else if (plan.needsUserApproval && !planApproved) {
    planApproved = true;
  } else {
    throw new Error(
      "Tasdiqlash uchun kutilayotgan vazifa aniqlanmadi."
    );
  }

  const savedContext = progress.savedContext || context;

  const updatedResult = {
    executedTasks: progress.executedTasks,
    completedTaskIds: [...progress.completedIds],
    approvedTaskIds: [...approvedIds],
    planApproved,
    pendingApproval: false,
    pendingTask: null,
    savedContext,
  };

  const claimedTask = await claimApprovedTask(taskId, userId);

  if (!claimedTask) {
    return {
      success: false,
      taskId,
      status: (await getTask(taskId, userId))?.status ?? "unknown",
      error: "Vazifani boshqa jarayon davom ettirmoqda yoki holati o'zgargan.",
    };
  }

  try {
    await saveTaskResult(taskId, userId, updatedResult);

    await writeLog({
      taskId,
      userId,
      agent: "orchestrator",
      event: "task_approved",
      message: "Foydalanuvchi tasdiq berdi. Saqlangan reja davom ettirilmoqda.",
    });

    return await runSavedPlan({
      task: claimedTask,
      plan,
      savedResult: updatedResult,
      context: savedContext,
      signal,
    });
  } catch (error) {
    console.error(
      "Tasdiqlangan vazifani davom ettirishda xato:",
      error.message
    );

    if (error.message === "TASK_ABORTED" || signal?.aborted) {
      return cancelRunningTask(taskId, userId);
    }

    return failTask(taskId, userId);
  }
}

export async function rejectTask(taskId, { userId } = {}) {
  validateTaskId(taskId);
  validateUserId(userId);

  const task = await getTask(taskId, userId);

  if (!task) {
    throw new Error("Vazifa topilmadi.");
  }

  if (task.status !== "waiting_approval") {
    throw new Error(
      "Faqat tasdiq kutayotgan vazifani rad etish mumkin."
    );
  }

  const rejectedTask = await rejectWaitingTask(taskId, userId);

  if (!rejectedTask) {
    return {
      success: false,
      taskId,
      error: "Vazifani rad etib bo'lmadi. Holati o'zgargan bo'lishi mumkin.",
    };
  }

  await writeLog({
    taskId,
    userId,
    agent: "orchestrator",
    level: "warning",
    event: "task_rejected",
    message: "Foydalanuvchi vazifani rad etdi.",
  });

  return {
    success: true,
    status: "cancelled",
    taskId,
    message: "Vazifa bekor qilindi.",
  };
}

export async function resumeTask(taskId, options = {}) {
  return approveTask(taskId, options);
}

export async function getOrchestratorStatus(userId) {
  validateUserId(userId);

  const tasks = await listTasks(userId);

  return {
    name: "EDUVERSE AI ORCHESTRATOR",
    status: "ready",
    availableAgents: [...AVAILABLE_AGENTS],
    registeredAgents: listAgents(),
    taskStatistics: {
      total: tasks.length,
      pending: tasks.filter((item) => item.status === "pending").length,
      inProgress: tasks.filter((item) => item.status === "in_progress").length,
      waitingApproval: tasks.filter((item) => item.status === "waiting_approval").length,
      completed: tasks.filter((item) => item.status === "completed").length,
      failed: tasks.filter((item) => item.status === "failed").length,
      cancelled: tasks.filter((item) => item.status === "cancelled").length,
    },
  };
}

export async function getOrchestratorTasks(userId) {
  validateUserId(userId);
  return listTasks(userId);
}

export async function getOrchestratorTask(taskId, userId) {
  validateTaskId(taskId);
  validateUserId(userId);
  return getTask(taskId, userId);
}

export async function changeTaskStatus(taskId, status, userId) {
  validateTaskId(taskId);
  validateUserId(userId);

  if (status !== "cancelled") {
    throw new Error(
      "Holatni bu funksiya orqali o'zgartirib bo'lmaydi."
    );
  }

  const task = await getTask(taskId, userId);

  if (!task) {
    throw new Error("Vazifa topilmadi.");
  }

  if (task.status === "waiting_approval") {
    const cancelled = await rejectWaitingTask(taskId, userId);
    if (!cancelled) throw new Error("Vazifani bekor qilib bo'lmadi; holati o'zgargan.");
    return cancelled;
  }

  if (task.status === "pending") {
    return updateTaskStatus(taskId, "cancelled", userId);
  }

  throw new Error(
    "Kutilayotgan yoki tasdiq kutayotgan vazifani bekor qilish mumkin. Bajarilayotgan vazifa uchun ishga tushgan so'rovni bekor qiling."
  );
}