import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { eq, and, isNull, gt, desc, inArray } from "drizzle-orm";

import { db } from "../../../../db/index.js";
import {
  users,
  sessions,
  courses,
  lessons,
  enrollments,
  lessonProgress,
  assignments,
  assignmentSubmissions,
  quizzes,
  quizAttempts,
  userAchievements,
  studyPlans,
} from "../../../../db/schema.js";

export const dynamic = "force-dynamic";

const COOKIE_NAME = "eduverse_session";

function errorResponse(message, status) {
  return NextResponse.json(
    { success: false, error: message },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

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
      email: users.email,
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

function getDateKey(dateValue) {
  const d = new Date(dateValue);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// GET — O'quvchining barcha rivojlanish ko'rsatkichlari
export async function GET() {
  try {
    const auth = await authenticateUser();
    if (auth.error) return errorResponse(auth.error, auth.status);

    const { user } = auth;

    // 1. E'lon qilingan barcha kurslar va o'quvchi yozilgan kurslar
    const publishedCourses = await db
      .select({
        id: courses.id,
        title: courses.title,
        description: courses.description,
        category: courses.category,
        level: courses.level,
      })
      .from(courses)
      .where(eq(courses.isPublished, true))
      .orderBy(desc(courses.createdAt));

    const userEnrollments = await db
      .select({
        id: enrollments.id,
        courseId: enrollments.courseId,
        enrolledAt: enrollments.enrolledAt,
      })
      .from(enrollments)
      .where(eq(enrollments.userId, user.id));

    const enrolledCourseIds = userEnrollments.map((e) => e.courseId);

    // 2. Tugatilgan darslar
    const completedLessonsRows = await db
      .select({
        id: lessonProgress.id,
        lessonId: lessonProgress.lessonId,
        completedAt: lessonProgress.completedAt,
      })
      .from(lessonProgress)
      .where(eq(lessonProgress.userId, user.id))
      .orderBy(desc(lessonProgress.completedAt));

    const completedLessonIdSet = new Set(
      completedLessonsRows.map((row) => row.lessonId)
    );

    // Yozilgan kurslarning darslari, topshiriqlari va testlari
    let courseLessons = [];
    let courseAssignments = [];
    let courseQuizzes = [];

    if (enrolledCourseIds.length > 0) {
      courseLessons = await db
        .select({
          id: lessons.id,
          courseId: lessons.courseId,
          title: lessons.title,
          position: lessons.position,
        })
        .from(lessons)
        .where(inArray(lessons.courseId, enrolledCourseIds));

      courseAssignments = await db
        .select({
          id: assignments.id,
          courseId: assignments.courseId,
          title: assignments.title,
          maxScore: assignments.maxScore,
          dueDate: assignments.dueDate,
        })
        .from(assignments)
        .where(inArray(assignments.courseId, enrolledCourseIds));

      courseQuizzes = await db
        .select({
          id: quizzes.id,
          courseId: quizzes.courseId,
          title: quizzes.title,
          topic: quizzes.topic,
          totalQuestions: quizzes.totalQuestions,
        })
        .from(quizzes)
        .where(inArray(quizzes.courseId, enrolledCourseIds));
    }

    // 3. Topshiriq va test natijalari
    const userSubmissions = await db
      .select({
        id: assignmentSubmissions.id,
        assignmentId: assignmentSubmissions.assignmentId,
        score: assignmentSubmissions.score,
        status: assignmentSubmissions.status,
        submittedAt: assignmentSubmissions.submittedAt,
      })
      .from(assignmentSubmissions)
      .where(eq(assignmentSubmissions.userId, user.id))
      .orderBy(desc(assignmentSubmissions.submittedAt));

    const userQuizAttempts = await db
      .select({
        id: quizAttempts.id,
        quizId: quizAttempts.quizId,
        score: quizAttempts.score,
        correctCount: quizAttempts.correctCount,
        totalCount: quizAttempts.totalCount,
        completedAt: quizAttempts.completedAt,
      })
      .from(quizAttempts)
      .where(eq(quizAttempts.userId, user.id))
      .orderBy(desc(quizAttempts.completedAt));

    // Har bir kurs bo'yicha progress
    const enrolledCoursesMap = new Map(
      publishedCourses
        .filter((c) => enrolledCourseIds.includes(c.id))
        .map((c) => [c.id, c])
    );

    const courseProgress = enrolledCourseIds
      .map((courseId) => {
        const course = enrolledCoursesMap.get(courseId);
        if (!course) return null;

        const lessonsInCourse = courseLessons.filter(
          (l) => l.courseId === courseId
        );
        const completedInCourse = lessonsInCourse.filter((l) =>
          completedLessonIdSet.has(l.id)
        );

        const totalLessons = lessonsInCourse.length;
        const completedCount = completedInCourse.length;
        const progressPercent =
          totalLessons > 0
            ? Math.round((completedCount / totalLessons) * 100)
            : 0;

        return {
          courseId: course.id,
          title: course.title,
          category: course.category,
          level: course.level,
          totalLessons,
          completedLessons: completedCount,
          progressPercent,
        };
      })
      .filter(Boolean);

    // Umumiy rivojlanish foizi
    const totalEnrolledLessons = courseLessons.length;
    const totalCompletedInEnrolled = courseLessons.filter((l) =>
      completedLessonIdSet.has(l.id)
    ).length;

    const lessonRate =
      totalEnrolledLessons > 0
        ? totalCompletedInEnrolled / totalEnrolledLessons
        : 0;
    const assignmentRate =
      courseAssignments.length > 0
        ? Math.min(1, userSubmissions.length / courseAssignments.length)
        : null;
    const quizRate =
      courseQuizzes.length > 0
        ? Math.min(1, userQuizAttempts.length / courseQuizzes.length)
        : null;

    const activeMetrics = [
      totalEnrolledLessons > 0 ? lessonRate : null,
      assignmentRate,
      quizRate,
    ].filter((v) => v !== null);

    const overallProgress =
      activeMetrics.length > 0
        ? Math.round(
            (activeMetrics.reduce((sum, v) => sum + v, 0) /
              activeMetrics.length) *
              100
          )
        : 0;

    // Avtomatik badge'larni tekshirish va berish
    const earnedBadgesToCheck = [];
    if (enrolledCourseIds.length >= 1) {
      earnedBadgesToCheck.push({
        code: "first_enroll",
        title: "Ilk qadam",
        description: "Birinchi o'quv kursiga muvaffaqiyatli yozildingiz.",
        xpReward: 30,
      });
    }
    if (completedLessonsRows.length >= 1) {
      earnedBadgesToCheck.push({
        code: "first_lesson",
        title: "Dars boshlovchisi",
        description: "Birinchi darsni to'liq tugatdingiz.",
        xpReward: 40,
      });
    }
    if (userSubmissions.length >= 1) {
      earnedBadgesToCheck.push({
        code: "first_assignment",
        title: "Amaliyotchi",
        description: "Birinchi amaliy topshiriqni topshirdingiz.",
        xpReward: 50,
      });
    }
    if (userQuizAttempts.length >= 1) {
      earnedBadgesToCheck.push({
        code: "first_quiz",
        title: "Bilim sinovchisi",
        description: "Birinchi testni muvaffaqiyatli yakunladingiz.",
        xpReward: 50,
      });
    }

    for (const badge of earnedBadgesToCheck) {
      await db
        .insert(userAchievements)
        .values({
          userId: user.id,
          code: badge.code,
          title: badge.title,
          description: badge.description,
          xpReward: badge.xpReward,
        })
        .onConflictDoNothing();
    }

    const achievements = await db
      .select({
        id: userAchievements.id,
        code: userAchievements.code,
        title: userAchievements.title,
        description: userAchievements.description,
        xpReward: userAchievements.xpReward,
        earnedAt: userAchievements.earnedAt,
      })
      .from(userAchievements)
      .where(eq(userAchievements.userId, user.id))
      .orderBy(desc(userAchievements.earnedAt));

    // XP va Level hisoblash (faqat real faollikdan)
    const lessonsXp = completedLessonsRows.length * 20;
    const assignmentsXp = userSubmissions.length * 30;
    const quizzesXp = userQuizAttempts.reduce(
      (sum, q) => sum + 25 + Math.round((q.score || 0) / 4),
      0
    );
    const badgesXp = achievements.reduce((sum, a) => sum + (a.xpReward || 0), 0);

    const totalXp = lessonsXp + assignmentsXp + quizzesXp + badgesXp;
    const xpPerLevel = 200;
    const level = Math.floor(totalXp / xpPerLevel) + 1;
    const currentLevelXp = totalXp % xpPerLevel;
    const levelProgressPercent = Math.round((currentLevelXp / xpPerLevel) * 100);

    // Haftalik o'qish statistikasi (oxirgi 7 kun)
    const dayNames = ["Yak", "Dush", "Sesh", "Chor", "Pay", "Jum", "Shan"];
    const weeklyMap = new Map();
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = getDateKey(d);
      weeklyMap.set(key, {
        date: key,
        day: dayNames[d.getDay()],
        lessons: 0,
        assignments: 0,
        quizzes: 0,
        total: 0,
      });
    }

    for (const row of completedLessonsRows) {
      const key = getDateKey(row.completedAt);
      if (weeklyMap.has(key)) {
        const entry = weeklyMap.get(key);
        entry.lessons += 1;
        entry.total += 1;
      }
    }

    for (const row of userSubmissions) {
      const key = getDateKey(row.submittedAt);
      if (weeklyMap.has(key)) {
        const entry = weeklyMap.get(key);
        entry.assignments += 1;
        entry.total += 1;
      }
    }

    for (const row of userQuizAttempts) {
      const key = getDateKey(row.completedAt);
      if (weeklyMap.has(key)) {
        const entry = weeklyMap.get(key);
        entry.quizzes += 1;
        entry.total += 1;
      }
    }

    const weeklyStats = Array.from(weeklyMap.values());

    // Kuchli va zaif tomonlar (fan/kategoriya va test mavzulari bo'yicha)
    const quizMap = new Map(courseQuizzes.map((q) => [q.id, q]));
    const topicScores = new Map();

    for (const attempt of userQuizAttempts) {
      const quiz = quizMap.get(attempt.quizId);
      const topicName = quiz?.topic || "Umumiy";
      if (!topicScores.has(topicName)) {
        topicScores.set(topicName, { sum: 0, count: 0 });
      }
      const stat = topicScores.get(topicName);
      stat.sum += attempt.score;
      stat.count += 1;
    }

    const strengths = [];
    const weaknesses = [];

    for (const [topic, stat] of topicScores.entries()) {
      const avg = Math.round(stat.sum / stat.count);
      if (avg >= 75) {
        strengths.push({ topic, averageScore: avg, source: "Test natijasi" });
      } else {
        weaknesses.push({ topic, averageScore: avg, source: "Test natijasi" });
      }
    }

    for (const cp of courseProgress) {
      if (cp.totalLessons > 0) {
        if (cp.progressPercent >= 70) {
          strengths.push({
            topic: cp.title,
            averageScore: cp.progressPercent,
            source: "Kurs progressi",
          });
        } else if (cp.progressPercent > 0 && cp.progressPercent < 50) {
          weaknesses.push({
            topic: cp.title,
            averageScore: cp.progressPercent,
            source: "Kurs progressi",
          });
        }
      }
    }

    // O'rtacha test natijasi
    const averageQuizScore =
      userQuizAttempts.length > 0
        ? Math.round(
            userQuizAttempts.reduce((s, q) => s + q.score, 0) /
              userQuizAttempts.length
          )
        : 0;

    // Shaxsiy o'quv rejasi
    const plans = await db
      .select({
        id: studyPlans.id,
        courseId: studyPlans.courseId,
        title: studyPlans.title,
        priority: studyPlans.priority,
        targetDate: studyPlans.targetDate,
        isCompleted: studyPlans.isCompleted,
        createdAt: studyPlans.createdAt,
      })
      .from(studyPlans)
      .where(eq(studyPlans.userId, user.id))
      .orderBy(desc(studyPlans.createdAt));

    return NextResponse.json(
      {
        success: true,
        data: {
          overallProgress,
          xp: {
            totalXp,
            level,
            currentLevelXp,
            xpPerLevel,
            levelProgressPercent,
          },
          summary: {
            enrolledCoursesCount: courseProgress.length,
            completedLessonsCount: completedLessonsRows.length,
            totalEnrolledLessons,
            completedAssignmentsCount: userSubmissions.length,
            totalAssignmentsCount: courseAssignments.length,
            quizAttemptsCount: userQuizAttempts.length,
            averageQuizScore,
          },
          courseProgress,
          availableCourses: publishedCourses.filter(
            (c) => !enrolledCourseIds.includes(c.id)
          ),
          quizResults: userQuizAttempts.slice(0, 6).map((a) => ({
            id: a.id,
            title: quizMap.get(a.quizId)?.title || "Test",
            topic: quizMap.get(a.quizId)?.topic || "Umumiy",
            score: a.score,
            correctCount: a.correctCount,
            totalCount: a.totalCount,
            completedAt: a.completedAt,
          })),
          achievements,
          weeklyStats,
          strengths,
          weaknesses,
          studyPlans: plans,
        },
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("STUDENT_DEVELOPMENT_GET_ERROR:", error);
    return errorResponse(
      "Rivojlanish ma'lumotlarini yuklashda xatolik yuz berdi.",
      500
    );
  }
}

// POST — Shaxsiy o'quv rejasiga yangi vazifa qo'shish
export async function POST(request) {
  try {
    const auth = await authenticateUser();
    if (auth.error) return errorResponse(auth.error, auth.status);

    let body;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Yuborilgan JSON noto'g'ri.", 400);
    }

    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const priority = ["low", "medium", "high"].includes(body?.priority)
      ? body.priority
      : "medium";

    if (!title || title.length > 200) {
      return errorResponse("Reja sarlavhasini to'g'ri kiriting.", 400);
    }

    const [created] = await db
      .insert(studyPlans)
      .values({
        userId: auth.user.id,
        title,
        priority,
        isCompleted: false,
      })
      .returning();

    return NextResponse.json(
      { success: true, plan: created },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("STUDY_PLAN_POST_ERROR:", error);
    return errorResponse("O'quv rejasiga qo'shishda xatolik.", 500);
  }
}

// PATCH — Shaxsiy o'quv rejasidagi vazifa holatini o'zgartirish
export async function PATCH(request) {
  try {
    const auth = await authenticateUser();
    if (auth.error) return errorResponse(auth.error, auth.status);

    let body;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Yuborilgan JSON noto'g'ri.", 400);
    }

    const planId = typeof body?.id === "string" ? body.id : "";
    const isCompleted = Boolean(body?.isCompleted);

    if (!planId) {
      return errorResponse("Reja ID si ko'rsatilmagan.", 400);
    }

    const [updated] = await db
      .update(studyPlans)
      .set({ isCompleted })
      .where(
        and(eq(studyPlans.id, planId), eq(studyPlans.userId, auth.user.id))
      )
      .returning();

    if (!updated) {
      return errorResponse("Reja topilmadi.", 404);
    }

    return NextResponse.json(
      { success: true, plan: updated },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("STUDY_PLAN_PATCH_ERROR:", error);
    return errorResponse("Reja holatini yangilashda xatolik.", 500);
  }
}