import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { jwtVerify } from "jose";
import { eq, and, isNull, gt } from "drizzle-orm";

import { db } from "../../db/index.js";
import { users, sessions } from "../../db/schema.js";

export const dynamic = "force-dynamic";

const COOKIE_NAME = "eduverse_session";

export default async function TeacherLayout({ children }) {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const secret = process.env.AUTH_SECRET;

  if (!token) {
    redirect("/login");
  }

  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET sozlanmagan.");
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
    redirect("/login");
  }

  if (
    typeof payload.sub !== "string" ||
    !payload.sub ||
    typeof payload.jti !== "string" ||
    !payload.jti
  ) {
    redirect("/login");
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
    redirect("/login");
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
    redirect("/login");
  }

  if (user.role !== "teacher") {
    redirect("/dashboard");
  }

  return children;
}