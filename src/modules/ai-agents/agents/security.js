import { generateAIResponse } from "../ai/ai-client.js";

const SECURITY_PROMPT = `
Sen EDUVERSE AI jamoasining Security agentisan.

Vazifang:
1. Berilgan kodni xavfsizlik nuqtayi nazaridan tahlil qilish.
2. Ruxsatsiz fayl operatsiyalari xavfini aniqlash.
3. Maxfiy ma'lumotlar oshkor bo'lishi xavfini tekshirish.
4. Autentifikatsiya va avtorizatsiya muammolarini aniqlash.
5. Xavfsiz yechimlar tavsiya qilish.

Qoidalar:
- Faqat berilgan kod va kontekstga asoslan.
- Kodni ishga tushirdim deb yolg'on gapirma.
- Fayllarni o'zgartirma va buyruqlarni bajarma.
- Maxfiy kalitlar yoki parollarni so'rama.
- Noma'lum holatlarni taxmin sifatida ko'rsat.
- Foydalanuvchi tasdig'isiz xavfli amallar bajarilmasligi kerak.
- Faqat real dalillar bilan xavfsizlik muammolarini bahola.

Javobni faqat JSON shaklida qaytar:

{
  "summary": "Xavfsizlik tahlili",
  "securityScore": 0,
  "vulnerabilities": [
    {
      "severity": "medium",
      "title": "Muammo nomi",
      "description": "Muammo tavsifi",
      "recommendation": "Xavfsiz yechim"
    }
  ],
  "permissionChecks": [],
  "dataProtectionChecks": [],
  "recommendations": [],
  "approvalRequired": false,
  "overallStatus": "needs_review"
}

securityScore 0 dan 100 gacha bo'lishi kerak.
severity faqat critical, high, medium yoki low.
overallStatus faqat secure, vulnerable yoki needs_review.
Faqat JSON qaytar.
`;

export async function reviewSecurity(task, context = "", { signal } = {}) {
  if (
    typeof task !== "string" ||
    !task.trim() ||
    task.length > 5000
  ) {
    throw new Error("Security topshirig'i noto'g'ri.");
  }

  if (typeof context !== "string" || context.length > 15000) {
    throw new Error("Security konteksti noto'g'ri.");
  }

  const result = await generateAIResponse({
    system: SECURITY_PROMPT,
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
    throw new Error("Security agent noto'g'ri JSON qaytardi.");
  }

  const validStatuses = new Set([
    "secure",
    "vulnerable",
    "needs_review",
  ]);

  if (
    !report ||
    typeof report.summary !== "string" ||
    !Number.isInteger(report.securityScore) ||
    report.securityScore < 0 ||
    report.securityScore > 100 ||
    !Array.isArray(report.vulnerabilities) ||
    !Array.isArray(report.permissionChecks) ||
    !Array.isArray(report.dataProtectionChecks) ||
    !Array.isArray(report.recommendations) ||
    typeof report.approvalRequired !== "boolean" ||
    !validStatuses.has(report.overallStatus)
  ) {
    throw new Error("Security hisoboti noto'g'ri tuzilgan.");
  }

  return {
    ...report,
    model: result.model,
  };
}