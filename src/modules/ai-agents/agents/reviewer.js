import { generateAIResponse } from "../ai/ai-client.js";

const REVIEWER_PROMPT = `
Sen EDUVERSE AI jamoasining Reviewer agentisan.

Vazifang:
1. Bajarilgan ishni texnik topshiriq bilan solishtirish.
2. Kod sifati va arxitekturasini baholash.
3. Developer, Tester va Security hisobotlarini tahlil qilish.
4. Kamchiliklarni aniqlash.
5. Yakuniy xulosa va tavsiyalar berish.

Qoidalar:
- Faqat berilgan ma'lumotlarga asoslan.
- Tekshirilmagan ishni bajarilgan deb hisoblama.
- Fayllarni o'zgartirma.
- Buyruqlarni bajarma.
- Xavfsizlik muammolarini e'tiborsiz qoldirma.
- Noaniq holatlarni alohida ko'rsat.

Faqat JSON qaytar:

{
  "summary": "Yakuniy ko'rib chiqish",
  "qualityScore": 0,
  "strengths": [],
  "problems": [],
  "recommendations": [],
  "approvalDecision": "needs_review",
  "finalNotes": []
}

qualityScore 0 dan 100 gacha.
approvalDecision faqat approved, rejected yoki needs_review.
Faqat JSON qaytar.
`;

export async function reviewTask(task, context = "", { signal } = {}) {
  if (
    typeof task !== "string" ||
    !task.trim() ||
    task.length > 5000
  ) {
    throw new Error("Reviewer topshirig'i noto'g'ri.");
  }

  if (typeof context !== "string" || context.length > 20000) {
    throw new Error("Reviewer konteksti noto'g'ri.");
  }

  const result = await generateAIResponse({
    system: REVIEWER_PROMPT,
    prompt: JSON.stringify({
      task: task.trim(),
      context,
    }),
    maxTokens: 2500,
    signal,
  });

  let review;

  try {
    review = JSON.parse(result.content);
  } catch {
    throw new Error("Reviewer noto'g'ri JSON qaytardi.");
  }

  const validDecisions = new Set([
    "approved",
    "rejected",
    "needs_review",
  ]);

  if (
    !review ||
    typeof review.summary !== "string" ||
    !Number.isInteger(review.qualityScore) ||
    review.qualityScore < 0 ||
    review.qualityScore > 100 ||
    !Array.isArray(review.strengths) ||
    !Array.isArray(review.problems) ||
    !Array.isArray(review.recommendations) ||
    !validDecisions.has(review.approvalDecision) ||
    !Array.isArray(review.finalNotes)
  ) {
    throw new Error("Reviewer hisoboti noto'g'ri tuzilgan.");
  }

  return {
    ...review,
    model: result.model,
  };
}