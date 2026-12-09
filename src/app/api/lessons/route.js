import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { z } from "zod";
import {
  eq,
  and,
  isNull,
  gt,
  asc,
  max,
} from "drizzle-orm";

import { db } from "../../../db/index.js";
import {
  courses,
  lessons,
  sessions,
  users,
  enrollments,
} from "../../../db/schema.js";

export const dynamic = "force-dynamic";

const COOKIE_NAME = "eduverse_session";
const courseIdSchema = z.string().uuid();

function errorResponse(message, status) {
  return NextResponse.json(
    { success: false, error: message },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    }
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
    return {
      error: "Sessiya yaroqsiz yoki muddati tugagan.",
      status: 401,
    };
  }

  if (
    typeof payload.sub !== "string" ||
    typeof payload.jti !== "string"
  ) {
    return {
      error: "Sessiya ma'lumotlari noto'g'ri.",
      status: 401,
    };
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
    return {
      error: "Faol sessiya topilmadi.",
      status: 401,
    };
  }

  const [user] = await db
    .select({
      id: users.id,
      role: users.role,
    })
    .from(users)
    .where(eq(users.id, payload.sub))
    .limit(1);

  if (!user) {
    return {
      error: "Foydalanuvchi topilmadi.",
      status: 404,
    };
  }

  return { user, error: null };
}

// GET — kurs darslarini olish
export async function GET(request) {
  try {
    const auth = await authenticateUser();

    if (auth.error) {
      return errorResponse(auth.error, auth.status);
    }

    const { user } = auth;
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get("courseId");

    const parsedCourseId = courseIdSchema.safeParse(courseId);
    if (!parsedCourseId.success) {
      return errorResponse("courseId noto'g'ri formatda.", 400);
    }

    const [course] = await db
      .select()
      .from(courses)
      .where(eq(courses.id, courseId))
      .limit(1);

    if (!course) {
      return errorResponse("Kurs topilmadi.", 404);
    }

    const isOwner =
      user.role === "teacher" &&
      course.teacherId === user.id;

    if (!isOwner) {
      if (!course.isPublished) {
        return errorResponse("Bu kurs mavjud emas.", 404);
      }

      // Published courses remain discoverable in the catalog, but lesson
      // content is available only after enrollment.
      if (user.role === "student") {
        const [enrollment] = await db
          .select({ id: enrollments.id })
          .from(enrollments)
          .where(
            and(
              eq(enrollments.userId, user.id),
              eq(enrollments.courseId, course.id)
            )
          )
          .limit(1);

        if (!enrollment) {
          return errorResponse("Darslarni ko'rish uchun avval kursga yoziling.", 403);
        }
      }
    }

    const lessonList = await db
      .select({
        id: lessons.id,
        courseId: lessons.courseId,
        title: lessons.title,
        content: lessons.content,
        position: lessons.position,
        createdAt: lessons.createdAt,
      })
      .from(lessons)
      .where(eq(lessons.courseId, courseId))
      .orderBy(asc(lessons.position));

    return NextResponse.json(
      {
        success: true,
        count: lessonList.length,
        lessons: lessonList,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("LESSONS_GET_ERROR:", error);

    return errorResponse(
      "Darslarni yuklashda xatolik yuz berdi.",
      500
    );
  }
}

// POST — yangi dars qo'shish
export async function POST(request) {
  try {
    const auth = await authenticateUser();

    if (auth.error) {
      return errorResponse(auth.error, auth.status);
    }

    const { user } = auth;

    if (user.role !== "teacher") {
      return errorResponse(
        "Faqat o'qituvchilar dars qo'sha oladi.",
        403
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return errorResponse("JSON ma'lumotlari noto'g'ri.", 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return errorResponse("Ma'lumotlar formati noto'g'ri.", 400);
    }

    const courseId =
      typeof body.courseId === "string" ? body.courseId.trim() : "";

    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    const content =
      typeof body.content === "string" ? body.content.trim() : "";

    if (!courseId || !title || !content) {
      return errorResponse("Barcha maydonlarni to'ldiring.", 400);
    }

    if (!courseIdSchema.safeParse(courseId).success) {
      return errorResponse("Kurs ID formati noto'g'ri.", 400);
    }

    if (title.length > 180 || content.length > 50000) {
      return errorResponse("Ma'lumotlar uzunligi me'yordan oshdi.", 400);
    }

    const [course] = await db
      .select({
        id: courses.id,
        teacherId: courses.teacherId,
      })
      .from(courses)
      .where(
        and(
          eq(courses.id, courseId),
          eq(courses.teacherId, user.id)
        )
      )
      .limit(1);

    if (!course) {
      return errorResponse(
        "Kurs topilmadi yoki sizga tegishli emas.",
        404
      );
    }

    const [lastLesson] = await db
      .select({
        lastPosition: max(lessons.position),
      })
      .from(lessons)
      .where(eq(lessons.courseId, courseId));

    const nextPosition = Number(lastLesson?.lastPosition ?? 0) + 1;

    const [newLesson] = await db
      .insert(lessons)
      .values({
        courseId,
        title,
        content,
        position: nextPosition,
      })
      .returning();

    return NextResponse.json(
      {
        success: true,
        message: "Dars muvaffaqiyatli qo'shildi!",
        lesson: newLesson,
      },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("LESSONS_POST_ERROR:", error);

    return errorResponse(
      "Dars qo'shishda xatolik yuz berdi.",
      500
    );
  }
}