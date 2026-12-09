import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { z } from "zod";
import { eq, and, isNull, gt } from "drizzle-orm";

import { db } from "../../../../db/index.js";
import {
  users,
  sessions,
  courses,
  enrollments,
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
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.id, payload.sub))
    .limit(1);

  if (!user) {
    return { error: "Foydalanuvchi topilmadi.", status: 404 };
  }

  return { user, error: null };
}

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

    const courseId = typeof body?.courseId === "string" ? body.courseId : "";
    if (!z.string().uuid().safeParse(courseId).success) {
      return errorResponse("Kurs ID formati noto'g'ri.", 400);
    }

    // Faqat e'lon qilingan kursga yozilish mumkin
    const [course] = await db
      .select({ id: courses.id, title: courses.title })
      .from(courses)
      .where(and(eq(courses.id, courseId), eq(courses.isPublished, true)))
      .limit(1);

    if (!course) {
      return errorResponse("E'lon qilingan kurs topilmadi.", 404);
    }

    await db
      .insert(enrollments)
      .values({
        userId: auth.user.id,
        courseId: course.id,
      })
      .onConflictDoNothing();

    return NextResponse.json(
      {
        success: true,
        message: `"${course.title}" kursiga muvaffaqiyatli yozildingiz!`,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("STUDENT_ENROLL_ERROR:", error);
    return errorResponse("Kursga yozilishda xatolik yuz berdi.", 500);
  }
}