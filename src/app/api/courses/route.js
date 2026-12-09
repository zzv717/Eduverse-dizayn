import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import {
  eq,
  and,
  isNull,
  gt,
  desc,
} from "drizzle-orm";

import { db } from "../../../db/index.js";
import {
  courses,
  sessions,
  users,
} from "../../../db/schema.js";

export const dynamic = "force-dynamic";

const COOKIE_NAME = "eduverse_session";
const COURSE_LEVELS = [
  "beginner",
  "intermediate",
  "advanced",
];

// Umumiy javob funksiyasi
function errorResponse(message, status) {
  return NextResponse.json(
    { success: false, error: message },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    }
  );
}

// Foydalanuvchi sessiyasini tekshirish
async function authenticateUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const secret = process.env.AUTH_SECRET;

  if (!token || !secret || secret.length < 32) {
    return {
      error: "Avval tizimga kiring.",
      status: 401,
    };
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

  return {
    user,
    error: null,
  };
}

// GET — kurslar ro'yxatini olish
export async function GET() {
  try {
    const auth = await authenticateUser();

    if (auth.error) {
      return errorResponse(auth.error, auth.status);
    }

    const { user } = auth;

    // O'qituvchi: faqat o'z kurslari.
    // O'quvchi va boshqa rollar: faqat e'lon qilingan kurslar.
    const condition =
      user.role === "teacher"
        ? eq(courses.teacherId, user.id)
        : eq(courses.isPublished, true);

    const courseList = await db
      .select({
        id: courses.id,
        title: courses.title,
        description: courses.description,
        category: courses.category,
        level: courses.level,
        teacherId: courses.teacherId,
        isPublished: courses.isPublished,
        createdAt: courses.createdAt,
      })
      .from(courses)
      .where(condition)
      .orderBy(desc(courses.createdAt));

    return NextResponse.json(
      {
        success: true,
        count: courseList.length,
        courses: courseList,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("COURSES_GET_ERROR:", error);

    return errorResponse(
      "Kurslarni yuklashda xatolik yuz berdi.",
      500
    );
  }
}

// POST — yangi kurs yaratish
export async function POST(request) {
  try {
    const auth = await authenticateUser();

    if (auth.error) {
      return errorResponse(auth.error, auth.status);
    }

    const { user } = auth;

    if (user.role !== "teacher") {
      return errorResponse(
        "Faqat o'qituvchilar kurs yarata oladi.",
        403
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return errorResponse(
        "Yuborilgan JSON ma'lumotlari noto'g'ri.",
        400
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return errorResponse(
        "Ma'lumotlar formati noto'g'ri.",
        400
      );
    }

    const title =
      typeof body.title === "string"
        ? body.title.trim()
        : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    const category =
      typeof body.category === "string"
        ? body.category.trim()
        : "";

    const level =
      typeof body.level === "string"
        ? body.level
        : "beginner";

    if (!title || !description || !category) {
      return errorResponse(
        "Barcha maydonlarni to'ldiring.",
        400
      );
    }

    if (
      title.length > 180 ||
      description.length > 5000 ||
      category.length > 100
    ) {
      return errorResponse(
        "Kiritilgan ma'lumotlar belgilangan uzunlikdan oshdi.",
        400
      );
    }

    if (!COURSE_LEVELS.includes(level)) {
      return errorResponse(
        "Kurs darajasi noto'g'ri.",
        400
      );
    }

    const [newCourse] = await db
      .insert(courses)
      .values({
        title,
        description,
        category,
        level,
        teacherId: user.id,
        isPublished: false,
      })
      .returning({
        id: courses.id,
        title: courses.title,
        description: courses.description,
        category: courses.category,
        level: courses.level,
        teacherId: courses.teacherId,
        isPublished: courses.isPublished,
        createdAt: courses.createdAt,
      });

    return NextResponse.json(
      {
        success: true,
        message: "Kurs muvaffaqiyatli yaratildi!",
        course: newCourse,
      },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("COURSES_POST_ERROR:", error);

    return errorResponse(
      "Kurs yaratishda xatolik yuz berdi.",
      500
    );
  }
}