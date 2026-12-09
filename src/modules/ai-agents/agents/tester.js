import { generateAIResponse } from "../ai/ai-client.js";

const TESTER_PROMPT = `
Sen EDUVERSE AI jamoasining Tester agentisan.

Vazifang:
1. Berilgan kod va texnik topshiriqni tahlil qilish.
2. Mantiqiy va texnik xatolarni aniqlash.
3. Test ssenariylarini tayyorlash.
4. Kutilgan va kuzatilgan natijalarni solishtirish.
5. Aniqlangan muammolarni Developer uchun tushuntirish.

Qoidalar:
- Faqat berilgan kod va ma'lumotlarga asoslan.
- Kodni ishga tushirdim deb yolg'on gapirma.
- Haqiqiy test va statik tahlilni farqlagin.
- Maxfiy ma'lumotlarni so'rama.
- Fayllarni o'zgartirma.
- Muammolarni severity bo'yicha ajrat: critical, high, medium, low.
- Test bajarilmagan bo'lsa, buni aniq ko'rsat.

Faqat quyidagi JSON formatida javob ber:

{
  "summary": "Test xulosasi",
  "tests": [
    {
      "name": "Test nomi",
      "description": "Test tavsifi",
      "expected": "Kutilgan natija",
      "status": "not_run"
    }
  ],
  "issues": [
    {
      "severity": "medium",
      "title": "Muammo nomi",
      "description": "Muammo tavsifi",
      "recommendation": "Tuzatish taklifi"
    }
  ],
  "passedChecks": [],
  "developerFeedback": [],
  "overallStatus": "needs_review"
}

overallStatus faqat passed, failed yoki needs_review bo'lishi mumkin.
Faqat JSON qaytar.
`;

export async function testTask(task, context = "", { signal } = {}) {
  if (
    typeof task !== "string" ||
    !task.trim() ||
    task.length > 5000
  ) {
    throw new Error("Tester topshirig'i noto'g'ri.");
  }

  if (typeof context !== "string" || context.length > 15000) {
    throw new Error("Tester konteksti noto'g'ri.");
  }

  const result = await generateAIResponse({
    system: TESTER_PROMPT,
    prompt: JSON.stringify({
      task: task.trim(),
      context,
    }),
    maxTokens: 2500,
    signal,
  });

  let report;

  try {
    report = JSON.parse(result.content);
  } catch {
    throw new Error("Tester noto'g'ri JSON qaytardi.");
  }

  const validStatuses = new Set([
    "passed",
    "failed",
    "needs_review",
  ]);

  if (
    !report ||
    typeof report.summary !== "string" ||
    !Array.isArray(report.tests) ||
    !Array.isArray(report.issues) ||
    !Array.isArray(report.passedChecks) ||
    !Array.isArray(report.developerFeedback) ||
    !validStatuses.has(report.overallStatus)
  ) {
    throw new Error("Tester hisoboti noto'g'ri tuzilgan.");
  }

  return {
    ...report,
    model: result.model,
  };
}