import { generateAIResponse } from "../ai/ai-client.js";
import { writeProjectFile } from "../core/project-writer.js";

const DEVELOPER_PROMPT = `
Sen EDUVERSE AI jamoasining Developer agentisan.

Vazifang:
1. Texnik topshiriqni tahlil qilish.
2. Toza, tushunarli va modulli kod taklif qilish.
3. Next.js App Router va JavaScript arxitekturasiga rioya qilish.
4. Mavjud loyiha tuzilishini buzmaslik.
5. Xavfsiz va samarali yechimlar ishlab chiqish.

Qoidalar:
- Faqat berilgan kontekstdan foydalan.
- Mavjud fayllarni ko'rganman deb yolg'on gapirma.
- Maxfiy kalitlarni so'rama.
- Fayllarni o'zgartirma va buyruqlarni bajarma.
- Xavfli yoki buzuvchi kod taklif qilma.
- Keraksiz kutubxonalarni qo'shishni tavsiya qilma.
- Kodni imkon qadar kichik va modulli yoz.

Faqat JSON qaytar:
{
  "summary": "Ishning qisqacha mazmuni",
  "files": [
    {
      "path": "src/example.js",
      "action": "create",
      "content": "Taklif qilinayotgan kod",
      "reason": "Nima uchun kerak"
    }
  ],
  "dependencies": [],
  "risks": [],
  "notes": []
}

action faqat create yoki update bo'lishi mumkin.
`;

function validateProposal(proposal) {
  if (
    !proposal ||
    typeof proposal !== "object" ||
    typeof proposal.summary !== "string" ||
    !Array.isArray(proposal.files) ||
    !Array.isArray(proposal.dependencies) ||
    !Array.isArray(proposal.risks) ||
    !Array.isArray(proposal.notes)
  ) {
    throw new Error("Developer natijasi noto'g'ri tuzilgan.");
  }

  for (const file of proposal.files) {
    if (
      !file ||
      typeof file.path !== "string" ||
      !["create", "update"].includes(file.action) ||
      typeof file.content !== "string" ||
      typeof file.reason !== "string"
    ) {
      throw new Error("Developer fayl takliflaridan biri noto'g'ri.");
    }
  }
}

export async function developTask(task, context = "", { signal } = {}) {
  if (
    typeof task !== "string" ||
    !task.trim() ||
    task.length > 5000
  ) {
    throw new Error("Developer topshirig'i noto'g'ri.");
  }

  if (typeof context !== "string" || context.length > 15000) {
    throw new Error("Developer konteksti noto'g'ri.");
  }

  const result = await generateAIResponse({
    system: DEVELOPER_PROMPT,
    prompt: JSON.stringify({
      task: task.trim(),
      context,
    }),
    maxTokens: 4000,
    signal,
  });

  let proposal;

  try {
    proposal = JSON.parse(result.content);
  } catch {
    throw new Error("Developer noto'g'ri JSON qaytardi.");
  }

  validateProposal(proposal);

  return {
    ...proposal,
    model: result.model,
  };
}

// Faqat tasdiqlangan fayllarni Writer orqali yozish.
export async function applyDeveloperProposal(
  proposal,
  {
    taskId,
    userId,
    approvalIdsByPath,
  } = {}
) {
  validateProposal(proposal);

  if (
    typeof taskId !== "string" ||
    typeof userId !== "string" ||
    !approvalIdsByPath ||
    typeof approvalIdsByPath !== "object" ||
    Array.isArray(approvalIdsByPath)
  ) {
    throw new Error("Developer yozish parametrlari noto'g'ri.");
  }

  const results = [];

  for (const file of proposal.files) {
    const approvalId = approvalIdsByPath[file.path];

    if (typeof approvalId !== "string" || !approvalId.trim()) {
      results.push({
        path: file.path,
        success: false,
        error: "Ushbu fayl uchun tasdiq mavjud emas.",
      });

      continue;
    }

    try {
      const result = await writeProjectFile({
        filePath: file.path,
        content: file.content,
        action: file.action,
        approvalId,
        taskId,
        userId,
        agent: "developer",
      });

      results.push(result);
    } catch (error) {
      results.push({
        path: file.path,
        success: false,
        error: error.message,
      });
    }
  }

  return {
    success: results.length > 0 &&
      results.every((item) => item.success),
    results,
  };
}