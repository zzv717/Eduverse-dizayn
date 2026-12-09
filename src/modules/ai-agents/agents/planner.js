import { generateAIResponse } from "../ai/ai-client.js";

const MAX_TASKS = 20;
const MAX_TEXT_LENGTH = 5000;

const ALLOWED_AGENTS = new Set([
  "researcher",
  "developer",
  "tester",
  "security",
  "reviewer",
]);

const PLANNER_SYSTEM_PROMPT = `
Sen EDUVERSE AI jamoasining Planner agentisan.

Vazifang:
1. Foydalanuvchi topshirig'ini tushunish.
2. Uni kichik va aniq vazifalarga ajratish.
3. Har bir vazifaga mos agentni tanlash.
4. Vazifalar ketma-ketligini belgilash.
5. Xavf va noaniqliklarni aniqlash.

Mavjud agentlar:
- researcher
- developer
- tester
- security
- reviewer

Faqat quyidagi JSON formatida javob ber:

{
  "summary": "Topshiriq mazmuni",
  "tasks": [
    {
      "id": 1,
      "agent": "researcher",
      "title": "Vazifa nomi",
      "description": "Vazifa tavsifi",
      "dependsOn": [],
      "requiresApproval": false
    }
  ],
  "risks": [
    "Xavf yoki noaniqlik tavsifi"
  ],
  "needsUserApproval": false
}

Qoidalar:
- JSON tashqarisida matn yozma.
- Faqat mavjud agentlardan foydalan.
- Har bir vazifaga noyob sonli ID ber.
- dependsOn ichida boshqa vazifalarning ID raqamlarini yoz.
- Vazifalar bog'liqligini to'g'ri belgila.
- Fayllarni o'zgartirish yoki o'chirish avtomatik bajarilmaydi.
- Bunday amallar uchun foydalanuvchi tasdig'i zarur.
- risks massivida oddiy matnlardan foydalan.
- Noaniqliklarni risks ichida ko'rsat.
- Keraksiz vazifalarni yaratma.
- Kodni o'zing bajarishga urinma.
`;

function validateText(value, field, maxLength = MAX_TEXT_LENGTH) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > maxLength
  ) {
    throw new Error(`Planner: ${field} noto'g'ri.`);
  }

  return value.trim();
}

function normalizeRisks(risks) {
  if (!Array.isArray(risks)) {
    throw new Error("Planner risks massivi noto'g'ri.");
  }

  return risks.map((risk, index) => {
    if (typeof risk === "string") {
      return validateText(risk, `risks[${index}]`, 1000);
    }

    if (!risk || typeof risk !== "object" || Array.isArray(risk)) {
      throw new Error(`Planner: risks[${index}] noto'g'ri.`);
    }

    const description =
      risk.description ||
      risk.message ||
      risk.title ||
      risk.detail ||
      risk.reason;

    if (typeof description === "string" && description.trim()) {
      const severity =
        typeof risk.severity === "string" ? risk.severity.trim() : "";

      const normalized = severity
        ? `[${severity}] ${description.trim()}`
        : description.trim();

      return validateText(normalized, `risks[${index}]`, 1000);
    }

    const fallback = JSON.stringify(risk);

    if (!fallback || fallback.length > 1000) {
      throw new Error(`Planner: risks[${index}] hajmi noto'g'ri.`);
    }

    return fallback;
  });
}

function validatePlan(plan) {
  if (!plan || typeof plan !== "object" || Array.isArray(plan)) {
    throw new Error("Planner javobi obyekt emas.");
  }

  validateText(plan.summary, "summary");

  if (
    !Array.isArray(plan.tasks) ||
    plan.tasks.length === 0 ||
    plan.tasks.length > MAX_TASKS
  ) {
    throw new Error("Planner vazifalari soni noto'g'ri.");
  }

  if (typeof plan.needsUserApproval !== "boolean") {
    throw new Error("Planner needsUserApproval qiymati noto'g'ri.");
  }

  const taskIds = new Set();

  for (const [index, task] of plan.tasks.entries()) {
    if (!task || typeof task !== "object" || Array.isArray(task)) {
      throw new Error(`Planner vazifasi #${index + 1} obyekt emas.`);
    }

    if (
      !Number.isSafeInteger(task.id) ||
      task.id < 1 ||
      taskIds.has(task.id)
    ) {
      throw new Error(
        `Planner vazifasi #${index + 1} ID noto'g'ri yoki takroriy.`
      );
    }

    taskIds.add(task.id);

    if (!ALLOWED_AGENTS.has(task.agent)) {
      throw new Error(`Planner vazifasi #${index + 1} agent noto'g'ri.`);
    }

    validateText(task.title, `tasks[${index}].title`, 200);
    validateText(task.description, `tasks[${index}].description`);

    if (!Array.isArray(task.dependsOn)) {
      throw new Error(
        `Planner vazifasi #${index + 1} dependsOn noto'g'ri.`
      );
    }

    if (typeof task.requiresApproval !== "boolean") {
      throw new Error(
        `Planner vazifasi #${index + 1} requiresApproval noto'g'ri.`
      );
    }
  }

  // Bog'liqliklarni tekshirish.
  for (const task of plan.tasks) {
    const dependencies = new Set();

    for (const dependencyId of task.dependsOn) {
      if (
        !Number.isSafeInteger(dependencyId) ||
        !taskIds.has(dependencyId) ||
        dependencyId === task.id ||
        dependencies.has(dependencyId)
      ) {
        throw new Error(
          `Planner vazifasi #${task.id} bog'liqliklari noto'g'ri.`
        );
      }

      dependencies.add(dependencyId);
    }
  }

  // Siklik bog'liqliklarni aniqlash.
  const taskMap = new Map(
    plan.tasks.map((task) => [task.id, task])
  );

  const visited = new Set();
  const active = new Set();

  function visit(taskId) {
    if (active.has(taskId)) {
      throw new Error(
        "Planner rejasida siklik bog'liqlik aniqlandi."
      );
    }

    if (visited.has(taskId)) return;

    active.add(taskId);

    const task = taskMap.get(taskId);

    for (const dependencyId of task.dependsOn) {
      visit(dependencyId);
    }

    active.delete(taskId);
    visited.add(taskId);
  }

  for (const task of plan.tasks) {
    visit(task.id);
  }

  return {
    ...plan,
    summary: plan.summary.trim(),
    risks: normalizeRisks(plan.risks ?? []),
    tasks: plan.tasks.map((task) => ({
      ...task,
      title: task.title.trim(),
      description: task.description.trim(),
    })),
  };
}

export async function createPlan(userTask, { signal } = {}) {
  if (
    typeof userTask !== "string" ||
    !userTask.trim() ||
    userTask.length > MAX_TEXT_LENGTH
  ) {
    throw new Error("Planner uchun topshiriq noto'g'ri.");
  }

  const result = await generateAIResponse({
    system: PLANNER_SYSTEM_PROMPT,
    prompt: userTask.trim(),
    maxTokens: 3000,
    signal,
  });

  let plan;

  try {
    const cleanedContent = result.content
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");

    plan = JSON.parse(cleanedContent);
  } catch {
    throw new Error("Planner AI javobi to'g'ri JSON formatida emas.");
  }

  const validatedPlan = validatePlan(plan);

  return {
    ...validatedPlan,
    model: result.model,
  };
}