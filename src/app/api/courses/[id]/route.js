import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { z } from "zod";
import { eq, and, isNull, gt } from "drizzle-orm";

import { db } from "../../../../db/index.js";
import {
  courses,
  sessions,
  users,
} from "../../../../db/schema.js";

export const dynamic = "force-dynamic";

const COOKIE_NAME = "eduverse_session";

const courseIdSchema = z.string().uuid();

const updateCourseSchema = z
  .object({
    title: z.string().trim().min(1).max(180).optional(),
    description: z.string().trim().min(1).max(5000).optional(),
    category: z.string().trim().min(1).max(100).optional(),
    level: z.enum(["beginner", "intermediate", "advanced"]).optional(),
    isPublished: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.category !== undefined ||
      data.level !== undefined ||
      data.isPublished !== undefined,
    {
      message: "Yangilash uchun kamida bitta maydon yuboring.",
    }
  );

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
    !payload.sub ||
    typeof payload.jti !== "string" ||
    !payload.jti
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

async function authorizeTeacherAndCourseId(context) {
  const auth = await authenticateUser();

  if (auth.error) {
    return { error: errorResponse(auth.error, auth.status) };
  }

  if (auth.user.role !== "teacher") {
    return {
      error: errorResponse(
        "Faqat o'qituvchilar kurslarni boshqara oladi.",
        403
      ),
    };
  }

  const params = await context?.params;
  const parsedId = courseIdSchema.safeParse(params?.id);

  if (!parsedId.success) {
    return {
      error: errorResponse("Kurs ID formati noto'g'ri.", 400),
    };
  }

  return {
    user: auth.user,
    courseId: parsedId.data,
    error: null,
  };
}

const courseReturningFields = {
  id: courses.id,
  title: courses.title,
  description: courses.description,
  category: courses.category,
  level: courses.level,
  teacherId: courses.teacherId,
  isPublished: courses.isPublished,
  createdAt: courses.createdAt,
  updatedAt: courses.updatedAt,
};

// GET — egasiga tegishli bitta kursni olish
export async function GET(_request, context) {
  try {
    const access = await authorizeTeacherAndCourseId(context);
    if (access.error) return access.error;

    const { user, courseId } = access;

    const [course] = await db
      .select(courseReturningFields)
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

    return NextResponse.json(
      {
        success: true,
        course,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("COURSE_GET_BY_ID_ERROR:", error);

    return errorResponse(
      "Kursni yuklashda xatolik yuz berdi.",
      500
    );
  }
}

// PATCH — kursni tahrirlash yoki nashr holatini o'zgartirish
export async function PATCH(request, context) {
  try {
    const access = await authorizeTeacherAndCourseId(context);
    if (access.error) return access.error;

    const { user, courseId } = access;

    let body;

    try {
      body = await request.json();
    } catch {
      return errorResponse(
        "Yuborilgan JSON ma'lumotlari noto'g'ri.",
        400
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return errorResponse("Ma'lumotlar formati noto'g'ri.", 400);
    }

    const validation = updateCourseSchema.safeParse(body);

    if (!validation.success) {
      return errorResponse(
        validation.error.issues[0]?.message ||
          "Kiritilgan ma'lumotlar noto'g'ri.",
        400
      );
    }

    const data = validation.data;
    const updateValues = {
      updatedAt: new Date(),
    };

    if (data.title !== undefined) updateValues.title = data.title;
    if (data.description !== undefined) {
      updateValues.description = data.description;
    }
    if (data.category !== undefined) updateValues.category = data.category;
    if (data.level !== undefined) updateValues.level = data.level;
    if (data.isPublished !== undefined) {
      updateValues.isPublished = data.isPublished;
    }

    const [updatedCourse] = await db
      .update(courses)
      .set(updateValues)
      .where(
        and(
          eq(courses.id, courseId),
          eq(courses.teacherId, user.id)
        )
      )
      .returning(courseReturningFields);

    if (!updatedCourse) {
      return errorResponse(
        "Kurs topilmadi yoki sizga tegishli emas.",
        404
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Kurs muvaffaqiyatli yangilandi!",
        course: updatedCourse,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("COURSE_PATCH_ERROR:", error);

    return errorResponse(
      "Kursni yangilashda xatolik yuz berdi.",
      500
    );
  }
}

// DELETE — faqat egasiga tegishli kursni o'chirish
export async function DELETE(_request, context) {
  try {
    const access = await authorizeTeacherAndCourseId(context);
    if (access.error) return access.error;

    const { user, courseId } = access;

    const [deletedCourse] = await db
      .delete(courses)
      .where(
        and(
          eq(courses.id, courseId),
          eq(courses.teacherId, user.id)
        )
      )
      .returning({
        id: courses.id,
        title: courses.title,
      });

    if (!deletedCourse) {
      return errorResponse(
        "Kurs topilmadi yoki sizga tegishli emas.",
        404
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Kurs muvaffaqiyatli o'chirildi!",
        deletedCourse,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("COURSE_DELETE_ERROR:", error);

    return errorResponse(
      "Kursni o'chirishda xatolik yuz berdi.",
      500
    );
  }
}