import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { eq, and, isNull } from "drizzle-orm";

import { db } from "../../../db/index.js";
import { sessions } from "../../../db/schema.js";

export const runtime = "nodejs";

export async function POST(request) {
  try {
    const authSecret = process.env.AUTH_SECRET;
    const token = request.cookies.get("eduverse_session")?.value;

    if (token && authSecret && authSecret.length >= 32) {
      try {
        const secretKey = new TextEncoder().encode(authSecret);

        const { payload } = await jwtVerify(token, secretKey, {
          algorithms: ["HS256"],
        });

        if (typeof payload.jti === "string") {
          await db
            .update(sessions)
            .set({ revokedAt: new Date() })
            .where(
              and(
                eq(sessions.tokenId, payload.jti),
                isNull(sessions.revokedAt)
              )
            );
        }
      } catch {
        // Token yaroqsiz yoki muddati tugagan bo'lsa ham
        // cookie tozalanadi.
      }
    }

    const response = NextResponse.json({
      success: true,
      message: "Tizimdan muvaffaqiyatli chiqdingiz.",
    });

    response.cookies.set("eduverse_session", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: new Date(0),
    });

    response.headers.set("Cache-Control", "no-store");

    return response;
  } catch (error) {
    console.error("LOGOUT API ERROR:", error);

    return NextResponse.json(
      { message: "Tizimdan chiqishda xatolik yuz berdi." },
      { status: 500 }
    );
  }
}