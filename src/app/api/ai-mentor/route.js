import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { eq, and, isNull, gt, desc, inArray } from "drizzle-orm";

import { db } from "../../../db/index.js";
import {
  users,
  sessions,
  courses,
  lessons,
  enrollments,
  lessonProgress,
  assignmentSubmissions,
  quizzes,
  quizAttempts,
  studyPlans,
} from "../../../db/schema.js";

export const dynamic = "force-dynamic";

const COOKIE_NAME = "eduverse_session";
const FIRST_BYTE_TIMEOUT_MS = 15000;

const DEFAULT_MODELS = (
  process.env.FREELLMAPI_MODELS ||
  "google/gemini-flash-lite-latest,groq/llama-3.3-70b-versatile,kilo/openrouter/free,auto:reliable"
)
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

async function authenticateUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const secret = process.env.AUTH_SECRET;

  if (!token || !secret || secret.length < 32) {
    return { error: "Avval tizimga kiring.", status: 401 };
  }

  let payload;
  try {
    const result = await jwtVerify(
      token,
      new TextEncoder().encode(secret),
      { algorithms: ["HS256"] }
    );
    payload = result.payload;
  } catch {
    return { error: "Sessiya yaroqsiz yoki muddati tugagan.", status: 401 };
  }

  if (typeof payload.sub !== "string" || typeof payload.jti !== "string") {
    return { error: "Sessiya ma'lumotlari noto'g'ri.", status: 401 };
  }

  const [activeSession] = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(
      and(
        eq(sessions.tokenId, payload.jti),
        eq(sessions.userId, payload.sub),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!activeSession) {
    return { error: "Faol sessiya topilmadi.", status: 401 };
  }

  const [user] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      role: users.role,
    })
    .from(users)
    .where(eq(users.id, payload.sub))
    .limit(1);

  if (!user) {
    return { error: "Foydalanuvchi topilmadi.", status: 404 };
  }

  return { user, error: null };
}

async function buildUserLearningContext(user) {
  if (user.role === "teacher") {
    const teacherCourses = await db
      .select({
        id: courses.id,
        title: courses.title,
        category: courses.category,
        level: courses.level,
        isPublished: courses.isPublished,
      })
      .from(courses)
      .where(eq(courses.teacherId, user.id));

    const courseIds = teacherCourses.map((c) => c.id);
    let enrolledCount = 0;
    if (courseIds.length > 0) {
      const enr = await db
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(inArray(enrollments.courseId, courseIds));
      enrolledCount = enr.length;
    }

    return [
      `Foydalanuvchi roli: O'qituvchi (${user.fullName}).`,
      `Yaratilgan kurslar soni: ${teacherCourses.length} ta (E'lon qilingan: ${teacherCourses.filter((c) => c.isPublished).length} ta).`,
      `Kurslarga yozilgan jami o'quvchilar soni: ${enrolledCount} ta.`,
      teacherCourses.length > 0
        ? `Kurslar ro'yxati: ${teacherCourses.map((c) => `${c.title} (${c.category}, ${c.level})`).join("; ")}.`
        : "Hozircha kurslar yaratilmagan.",
    ].join("\n");
  }

  const userEnrollments = await db
    .select({ courseId: enrollments.courseId })
    .from(enrollments)
    .where(eq(enrollments.userId, user.id));

  const enrolledIds = userEnrollments.map((e) => e.courseId);

  const completedLessons = await db
    .select({ lessonId: lessonProgress.lessonId })
    .from(lessonProgress)
    .where(eq(lessonProgress.userId, user.id));

  const completedSet = new Set(completedLessons.map((l) => l.lessonId));

  let courseSummaries = [];
  if (enrolledIds.length > 0) {
    const enrolledCourses = await db
      .select({
        id: courses.id,
        title: courses.title,
        category: courses.category,
        level: courses.level,
      })
      .from(courses)
      .where(inArray(courses.id, enrolledIds));

    const allLessons = await db
      .select({ id: lessons.id, courseId: lessons.courseId })
      .from(lessons)
      .where(inArray(lessons.courseId, enrolledIds));

    courseSummaries = enrolledCourses.map((c) => {
      const cLessons = allLessons.filter((l) => l.courseId === c.id);
      const done = cLessons.filter((l) => completedSet.has(l.id)).length;
      const pct = cLessons.length > 0 ? Math.round((done / cLessons.length) * 100) : 0;
      return `${c.title} (${c.category}, ${c.level}): ${done}/${cLessons.length} dars (${pct}%)`;
    });
  }

  const submissions = await db
    .select({ id: assignmentSubmissions.id, score: assignmentSubmissions.score })
    .from(assignmentSubmissions)
    .where(eq(assignmentSubmissions.userId, user.id));

  const attempts = await db
    .select({
      quizId: quizAttempts.quizId,
      score: quizAttempts.score,
    })
    .from(quizAttempts)
    .where(eq(quizAttempts.userId, user.id))
    .orderBy(desc(quizAttempts.completedAt))
    .limit(10);

  let quizSummaryText = "Hali test topshirilmagan.";
  if (attempts.length > 0) {
    const quizIds = attempts.map((a) => a.quizId);
    const quizRows = await db
      .select({ id: quizzes.id, title: quizzes.title, topic: quizzes.topic })
      .from(quizzes)
      .where(inArray(quizzes.id, quizIds));
    const qMap = new Map(quizRows.map((q) => [q.id, q]));
    quizSummaryText = attempts
      .map((a) => {
        const q = qMap.get(a.quizId);
        return `${q?.title || "Test"} (${q?.topic || "Umumiy"}): ${a.score}%`;
      })
      .join("; ");
  }

  const plans = await db
    .select({ title: studyPlans.title, isCompleted: studyPlans.isCompleted })
    .from(studyPlans)
    .where(eq(studyPlans.userId, user.id))
    .orderBy(desc(studyPlans.createdAt))
    .limit(8);

  return [
    `Foydalanuvchi: ${user.fullName} (O'quvchi).`,
    `Yozilgan kurslar (${courseSummaries.length} ta): ${courseSummaries.length > 0 ? courseSummaries.join(" | ") : "Hali kursga yozilmagan."}`,
    `Tugatilgan darslar soni: ${completedLessons.length} ta.`,
    `Topshirilgan amaliy ishlar soni: ${submissions.length} ta.`,
    `Test natijalari: ${quizSummaryText}`,
    `Shaxsiy o'quv rejasi: ${plans.length > 0 ? plans.map((p) => `${p.title} [${p.isCompleted ? "Bajarilgan" : "Jarayonda"}]`).join("; ") : "Hali reja kiritilmagan."}`,
  ].join("\n");
}

function formatForApi(msg) {
  const safeImage =
    typeof msg.imageDataUrl === "string" &&
    /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(msg.imageDataUrl) &&
    msg.imageDataUrl.length < 6_500_000
      ? msg.imageDataUrl
      : undefined;

  if (msg.role === "user" && safeImage) {
    const parts = [];
    parts.push({
      type: "text",
      text: msg.content.trim() || "Ushbu rasmni tahlil qilib tushuntirib ber.",
    });
    parts.push({ type: "image_url", image_url: { url: safeImage } });
    return { role: "user", content: parts };
  }

  return { role: msg.role, content: msg.content };
}

export async function POST(request) {
  const auth = await authenticateUser();
  if (auth.error) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  const baseUrl = process.env.FREELLMAPI_BASE_URL?.trim().replace(/\/+$/, "");
  const apiKey = process.env.FREELLMAPI_API_KEY?.trim();

  if (!baseUrl || !apiKey) {
    return Response.json(
      { error: "AI API kalitlari (.env.local) sozlanmagan." },
      { status: 500 }
    );
  }

  const MAX_REQUEST_BYTES = 7_000_000;
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_REQUEST_BYTES) {
    return Response.json({ error: "AI so'rovi hajmi 7 MB dan oshmasligi kerak." }, { status: 413 });
  }

  let messages;
  try {
    const body = await request.json();
    if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 20) {
      throw new Error("messages soni 1 dan 20 tagacha bo'lishi kerak.");
    }

    const validMessages = body.messages.filter(
      (m) =>
        m && (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" && m.content.length <= 12_000
    );
    const totalTextLength = validMessages.reduce((sum, item) => sum + item.content.length, 0);
    if (validMessages.length === 0 || totalTextLength > 40_000) {
      throw new Error("AI so'rovi matn chegarasidan oshdi.");
    }
    for (const item of validMessages) {
      if (item.imageDataUrl && !/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(item.imageDataUrl)) {
        throw new Error("Rasm faqat PNG, JPEG, WEBP yoki GIF bo'lishi mumkin.");
      }
      if (typeof item.imageDataUrl === "string" && item.imageDataUrl.length >= 6_500_000) {
        throw new Error("Rasm hajmi juda katta.");
      }
    }
    messages = validMessages.slice(-14).map((m) => ({
      role: m.role,
      content: m.content,
      imageDataUrl: m.imageDataUrl,
    }));
  } catch (error) {
    return Response.json({ error: error.message || "Noto'g'ri so'rov formati." }, { status: 400 });
  }

  const learningContext = await buildUserLearningContext(auth.user);

  const systemPrompt = `Sen EDUVERSE AI MENTOR — EDUVERSE raqamli ta'lim platformasining aqlli, samimiy va professional ta'lim yordamchisisan.
Qoidalar:
1. Sukut bo'yicha o'zbek tilida, lotin yozuvida aniq va tushunarli javob ber (foydalanuvchi boshqa tilda yozsa, o'sha tilda javob ber).
2. O'quvchiga shunchaki tayyor javob berib qo'ymasdan, mavzuni bosqichma-bosqich tushuntir, misollar keltir va fikrlashga yo'naltir.
3. Python, dasturlash va boshqa fanlarni sodda, aniq kod bloklari bilan tushuntir.
4. Matematik formulalarni LaTeX formatida ($...$ yoki $$...$$) yoz.
5. Quyida foydalanuvchining bazadan olingan HAQIQIY ma'lumotlari berilgan. Tahlil va o'quv rejasi tuzishda FAQAT shu ma'lumotlarga tayan, yo'q natijalarni to'qib chiqarma:

${learningContext}`;

  const hasImage = messages.some((m) => Boolean(m.imageDataUrl));
  const modelsToTry = hasImage
    ? [
        "google/gemini-flash-lite-latest",
        ...DEFAULT_MODELS.filter((m) => m !== "google/gemini-flash-lite-latest"),
      ]
    : DEFAULT_MODELS;

  let lastError = "AI serveri javob bermadi.";
  let lastStatus = 502;

  for (const model of modelsToTry) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FIRST_BYTE_TIMEOUT_MS);

    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          max_tokens: 2048,
          stream: true,
          messages: [
            { role: "system", content: systemPrompt },
            ...messages.map(formatForApi),
          ],
        }),
        signal: controller.signal,
      });

      if (res.ok && res.body) {
        return new Response(res.body, {
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            "X-Routed-Via": res.headers.get("x-routed-via") ?? model,
          },
        });
      }

      lastStatus = res.status || 502;
      try {
        const errData = await res.json();
        lastError = errData?.error?.message ?? lastError;
      } catch {
        // ignore
      }
    } catch (err) {
      console.error("AI_FETCH_ERROR:", model, err?.message, err?.cause?.code || "");
      lastError = `Ulanish xatosi: ${err?.message || "FreeLLMAPI javob bermadi"}`;
      lastStatus = 502;
    } finally {
      clearTimeout(timer);
    }
  }

  return Response.json({ error: lastError }, { status: lastStatus });
}