import { NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { SignJWT } from "jose";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";

import { db } from "../../../db/index.js";
import { users, sessions } from "../../../db/schema.js";

export const runtime = "nodejs";

const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;

const loginSchema = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  password: z.string().min(8).max(128),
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

    const validation = loginSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { message: "Email yoki parol formati noto'g'ri." },
        { status: 400 }
      );
    }

    const { email, password } = validation.data;

    if (Buffer.byteLength(password, "utf8") > 72) {
      return NextResponse.json(
        { message: "Email yoki parol noto'g'ri." },
        { status: 401 }
      );
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      return NextResponse.json(
        { message: "Email yoki parol noto'g'ri." },
        { status: 401 }
      );
    }

    const passwordMatches = await compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      return NextResponse.json(
        { message: "Email yoki parol noto'g'ri." },
        { status: 401 }
      );
    }

    const tokenId = randomUUID();
    const expiresAt = new Date(Date.now() + SESSION_DURATION);
    const secretKey = new TextEncoder().encode(authSecret);

    const token = await new SignJWT({
      role: user.role,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .setJti(tokenId)
      .setIssuedAt()
      .setExpirationTime("7d")
      .sign(secretKey);

    // Sessiyani PostgreSQL bazasiga yozish.
    await db.insert(sessions).values({
      userId: user.id,
      tokenId,
      expiresAt,
    });

    const response = NextResponse.json(
      {
        success: true,
        message: "Tizimga muvaffaqiyatli kirdingiz!",
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
        },
      },
      { status: 200 }
    );

    response.cookies.set("eduverse_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_DURATION / 1000,
    });

    response.headers.set("Cache-Control", "no-store");

    return response;

  } catch (error) {
    console.error("LOGIN API ERROR:", error);

    return NextResponse.json(
      { message: "Serverda xatolik yuz berdi." },
      { status: 500 }
    );
  }
}