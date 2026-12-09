import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { jwtVerify } from "jose";
import { eq, and, isNull, gt } from "drizzle-orm";
import Link from "next/link";

import { db } from "../../db/index.js";
import { users, sessions } from "../../db/schema.js";

export const dynamic = "force-dynamic";

const roleLabels = {
  student: "O'quvchi",
  teacher: "O'qituvchi",
  institution: "Ta'lim muassasasi vakili",
};

export default async function ProfilePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("eduverse_session")?.value;
  const secret = process.env.AUTH_SECRET;

  if (!token) redirect("/login");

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
    typeof payload.jti !== "string"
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

  if (!activeSession) redirect("/login");

  const [user] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, payload.sub))
    .limit(1);

  if (!user) redirect("/login");

  const initials = user.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <main className="edu-dashboard">
      <div className="dashboard-orb dashboard-orb-one" />
      <div className="dashboard-orb dashboard-orb-two" />

      <div className="dashboard-shell">
        <aside className="dashboard-sidebar">
          <Link href="/" className="dashboard-brand">
            <span className="dashboard-brand-icon">E</span>
            <span>Edu<span>verse</span></span>
          </Link>

          <div className="sidebar-label">WORKSPACE</div>

          <nav className="dashboard-nav">
            <Link href="/dashboard" className="dashboard-nav-link">
              <span>⌂</span>
              Bosh sahifa
            </Link>

            <Link href="/profile" className="dashboard-nav-link active">
              <span>◉</span>
              Mening profilim
            </Link>
          </nav>

          <div className="sidebar-bottom">
            <div className="sidebar-help">
              <span>✧</span>
              <strong>EDUVERSE</strong>
              <p>Kelajak ta&apos;limi shu yerdan boshlanadi.</p>
            </div>

            <Link href="/dashboard" className="dashboard-home-link">
              ← Dashboardga qaytish
            </Link>
          </div>
        </aside>

        <div className="dashboard-main">
          <header className="dashboard-topbar">
            <div>
              <span className="dashboard-breadcrumb">
                WORKSPACE / PROFILE
              </span>
              <p>Shaxsiy profil boshqaruvi</p>
            </div>

            <div className="dashboard-topbar-right">
              <div className="dashboard-online">
                <span className="status-dot" />
                Tizim faol
              </div>
              <div className="dashboard-top-avatar">
                {initials}
              </div>
            </div>
          </header>

          <section className="dashboard-modules">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-eyebrow">
                  PERSONAL ACCOUNT
                </span>
                <h2>Shaxsiy profilingiz</h2>
                <p>Hisobingiz haqidagi ma&apos;lumotlar.</p>
              </div>
            </div>

            <div className="dashboard-profile-card">
              <div className="profile-card-top">
                <span>YOUR PROFILE</span>
                <span className="profile-live">
                  <span className="status-dot" />
                  ACTIVE
                </span>
              </div>

              <div className="profile-avatar-large">
                {initials}
              </div>

              <h2>{user.fullName}</h2>
              <p className="profile-email">{user.email}</p>

              <div className="profile-divider" />

              <div className="profile-detail">
                <span>Hisob turi</span>
                <strong>{roleLabels[user.role] || user.role}</strong>
              </div>

              <div className="profile-detail">
                <span>Foydalanuvchi ID</span>
                <strong>{user.id.slice(0, 8)}...</strong>
              </div>

              <div className="profile-detail">
                <span>Ro&apos;yxatdan o&apos;tgan sana</span>
                <strong>
                  {new Date(user.createdAt).toLocaleDateString("uz-UZ")}
                </strong>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}