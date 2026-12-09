import { NextResponse } from "next/server";
import { SignJWT } from "jose";
import { hash } from "bcryptjs";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";

import { db } from "../../../db/index.js";
import { users, sessions } from "../../../db/schema.js";

export const runtime = "nodejs";

const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;

const registerSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254).toLowerCase(),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128),
  role: z.enum(["student", "teacher", "institution"]).default("student"),
}).superRefine((data, ctx) => {
  if (data.password !== data.confirmPassword) {
    ctx.addIssue({
      code: "custom",
      path: ["confirmPassword"],
      message: "Parollar bir xil emas.",
    });
  }
});

export async function POST(request) {
  try {
    const authSecret = process.env.AUTH_SECRET;

    if (!authSecret || authSecret.length < 32) {
      return NextResponse.json(
        { message: "Server konfiguratsiyasi tayyor emas." },
        { status: 500 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Noto'g'ri JSON ma'lumot." },
        { status: 400 }
      );
    }

    const validation = registerSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message:
            validation.error.issues[0]?.message ||
            "Ma'lumotlar noto'g'ri.",
          errors: validation.error.issues,
        },
        { status: 400 }
      );
    }

    const { name, email, password, role } = validation.data;

    if (Buffer.byteLength(password, "utf8") > 72) {
      return NextResponse.json(
        { message: "Parol juda uzun. 72 baytdan oshirmang." },
        { status: 400 }
      );
    }

    if (role !== "student") {
      return NextResponse.json(
        {
          message:
            "Bu rol uchun administrator tasdig'i talab qilinadi.",
        },
        { status: 403 }
      );
    }

    const existingUser = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existingUser.length > 0) {
      return NextResponse.json(
        { message: "Bu email bilan hisob allaqachon mavjud." },
        { status: 409 }
      );
    }

    const passwordHash = await hash(password, 12);

    // Har bir sessiya uchun alohida identifikator.
    const tokenId = randomUUID();
    const expiresAt = new Date(Date.now() + SESSION_DURATION);

    const secretKey = new TextEncoder().encode(authSecret);

    // Foydalanuvchi va sessiyani bitta tranzaksiyada saqlaymiz.
    const newUser = await db.transaction(async (tx) => {
      const [createdUser] = await tx
        .insert(users)
        .values({
          fullName: name,
          email,
          passwordHash,
          role: "student",
        })
        .returning({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          role: users.role,
        });

      const userToken = await new SignJWT({
        role: createdUser.role,
      })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(createdUser.id)
        .setJti(tokenId)
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(secretKey);

      await tx.insert(sessions).values({
        userId: createdUser.id,
        tokenId,
        expiresAt,
      });

      return {
        user: createdUser,
        token: userToken,
      };
    });

    const response = NextResponse.json(
      {
        success: true,
        message: "Hisob muvaffaqiyatli yaratildi!",
        user: newUser.user,
      },
      { status: 201 }
    );

    response.cookies.set("eduverse_session", newUser.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_DURATION / 1000,
    });

    return response;

  } catch (error) {
    if ((error?.cause ?? error)?.code === "23505") {
      return NextResponse.json(
        { message: "Bu email bilan hisob allaqachon mavjud." },
        { status: 409 }
      );
    }

    console.error("REGISTER API ERROR:", error);

    return NextResponse.json(
      { message: "Serverda xatolik yuz berdi." },
      { status: 500 }
    );
  }
}