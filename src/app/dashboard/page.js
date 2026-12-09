import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { jwtVerify } from "jose";
import { eq, and, isNull, gt } from "drizzle-orm";
import Link from "next/link";

import { db } from "../../db/index.js";
import { users, sessions } from "../../db/schema.js";
import LogoutButton from "../../components/shared/logout-button.js";

export const dynamic = "force-dynamic";

const roleLabels = {
  student: "O'quvchi",
  teacher: "O'qituvchi",
  institution: "Ta'lim muassasasi vakili",
};

const modules = [
  {
    icon: "◈",
    number: "01",
    title: "Shaxsiy profil",
    description: "Shaxsiy ma'lumotlar va hisob sozlamalari.",
    status: "Faol",
    active: true,
    href: "/profile",
  },
  {
    icon: "▤",
    number: "02",
    title: "Mening kurslarim",
    description: "Darslar va o'quv materiallari.",
    status: "Tez orada",
    active: false,
    href: "#courses",
  },
  {
    icon: "⌁",
    number: "03",
    title: "Rivojlanish markazi",
    description: "XP, kurs progressi, testlar va shaxsiy o'quv rejasi.",
    status: "Faol",
    active: true,
    href: "/dashboard/development",
  },
];

export default async function DashboardPage() {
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

  const now = new Date();

  const [activeSession] = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(
      and(
        eq(sessions.tokenId, payload.jti),
        eq(sessions.userId, payload.sub),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, now)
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

  const firstName = user.fullName.trim().split(/\s+/)[0];

  const initials = user.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const registrationDate = user.createdAt
    ? new Intl.DateTimeFormat("uz-UZ", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(new Date(user.createdAt))
    : "Ma'lumot mavjud emas";

  const shortId = `${user.id.slice(0, 8)}...`;

  return (
    <main className="edu-dashboard">
      <div className="dashboard-orb dashboard-orb-one" />
      <div className="dashboard-orb dashboard-orb-two" />

      <div className="dashboard-shell">

        {/* SIDEBAR */}

        <aside className="dashboard-sidebar">
          <Link href="/" className="dashboard-brand">
            <span className="dashboard-brand-icon">E</span>
            <span>
              Edu<span>verse</span>
            </span>
          </Link>

          <div className="sidebar-label">WORKSPACE</div>

          <nav className="dashboard-nav">
            <Link href="/dashboard" className="dashboard-nav-link active">
              <span>⌂</span>
              Bosh sahifa
            </Link>

            <Link href="/profile" className="dashboard-nav-link">
              <span>◉</span>
              Mening profilim
            </Link>

            <a href="#courses" className="dashboard-nav-link">
              <span>▤</span>
              Kurslar
            </a>

            <Link href="/dashboard/development" className="dashboard-nav-link">
              <span>⌁</span>
              Rivojlanish
            </Link>
            <Link href="/dashboard/ai-mentor" className="dashboard-nav-link">
              <span>✦</span>
              AI Mentor
            </Link>
          </nav>

          <div className="sidebar-bottom">
            <div className="sidebar-help">
              <span>✧</span>
              <strong>EDUVERSE</strong>
              <p>Kelajak ta&apos;limi shu yerdan boshlanadi.</p>
            </div>

            <Link href="/" className="dashboard-home-link">
              ← Bosh sahifaga qaytish
            </Link>

            <LogoutButton />
          </div>
        </aside>

        {/* MAIN */}

        <div className="dashboard-main">

          {/* TOPBAR */}

          <header className="dashboard-topbar">
            <div>
              <span className="dashboard-breadcrumb">
                WORKSPACE / OVERVIEW
              </span>
              <p>Shaxsiy boshqaruv markazi</p>
            </div>

            <div className="dashboard-topbar-right">
              <div className="dashboard-online">
                <span className="status-dot" />
                Tizim faol
              </div>

              <Link href="/profile" className="dashboard-top-avatar">
                {initials}
              </Link>
            </div>
          </header>

          {/* HERO */}

          <section className="dashboard-hero" id="overview">
            <div className="dashboard-hero-content">
              <span className="dashboard-eyebrow">
                <span>✦</span> YOUR DIGITAL LEARNING SPACE
              </span>

              <h1>
                Xush kelibsiz,
                <br />
                <span>{firstName}!</span>
              </h1>

              <p>
                EDUVERSE shaxsiy kabinetingizga xush kelibsiz.
                Bilim olish, rivojlanish va yangi imkoniyatlarni
                kashf qilishni boshlang.
              </p>

              <div className="dashboard-hero-tags">
                <span>◈ {roleLabels[user.role] || user.role}</span>
                <span>✦ Personal workspace</span>
              </div>

              <div className="dashboard-quick-actions">
                <Link href="/dashboard/development" className="dashboard-primary-action">
                  Rivojlanish markazi ↗
                </Link>

                <Link href="/profile" className="dashboard-secondary-action">
                  Profilimni ko&apos;rish
                </Link>
              </div>
            </div>

            {/* PROFILE CARD */}

            <div className="dashboard-profile-card" id="profile">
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
                <strong title={user.id}>{shortId}</strong>
              </div>

              <div className="profile-detail">
                <span>Ro&apos;yxatdan o&apos;tgan sana</span>
                <strong>{registrationDate}</strong>
              </div>
            </div>
          </section>

          {/* QUICK STATS */}

          <section className="dashboard-modules">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-eyebrow">
                  YOUR WORKSPACE
                </span>
                <h2>Shaxsiy boshqaruv</h2>
                <p>Hisobingiz va ta&apos;lim imkoniyatlaringiz.</p>
              </div>

              <span className="dashboard-section-count">
                EDUVERSE
              </span>
            </div>

            <div className="dashboard-module-grid">
              <article className="dashboard-module module-active">
                <div className="module-top">
                  <span className="module-icon">◉</span>
                  <span className="module-number">01</span>
                </div>
                <h3>Hisob holati</h3>
                <p>Profilingiz va hisobingiz faol.</p>
                <div className="module-bottom">
                  <span className="module-status-active">Faol</span>
                </div>
              </article>

              <article className="dashboard-module">
                <div className="module-top">
                  <span className="module-icon">▤</span>
                  <span className="module-number">02</span>
                </div>
                <h3>O&apos;quv kurslari</h3>
                <p>Kurslar bo&apos;limi ishlab chiqilmoqda.</p>
                <div className="module-bottom">
                  <span className="module-status">Tez orada</span>
                </div>
              </article>

              <Link href="/dashboard/development" className="dashboard-module module-active">
                <div className="module-top">
                  <span className="module-icon">⌁</span>
                  <span className="module-number">03</span>
                </div>
                <h3>Rivojlanish</h3>
                <p>XP, testlar, progress va o&apos;quv rejangiz tayyor.</p>
                <div className="module-bottom">
                  <span className="module-status-active">Faol</span>
                  <span className="module-arrow">↗</span>
                </div>
              </Link>
            </div>
          </section>

          {/* MODULES */}

          <section className="dashboard-modules" id="courses">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-eyebrow">
                  PLATFORM MODULES
                </span>
                <h2>Ta&apos;lim imkoniyatlari</h2>
                <p>Barcha muhim vositalar yagona raqamli makonda.</p>
              </div>

              <span className="dashboard-section-count">
                03 MODULES
              </span>
            </div>

            <div className="dashboard-module-grid">
              {modules.map((item) => (
                <Link
                  href={item.href}
                  className={`dashboard-module ${
                    item.active ? "module-active" : ""
                  }`}
                  key={item.number}
                >
                  <div className="module-top">
                    <span className="module-icon">{item.icon}</span>
                    <span className="module-number">{item.number}</span>
                  </div>

                  <h3>{item.title}</h3>
                  <p>{item.description}</p>

                  <div className="module-bottom">
                    <span
                      className={
                        item.active
                          ? "module-status-active"
                          : "module-status"
                      }
                    >
                      {item.status}
                    </span>
                    <span className="module-arrow">↗</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* ANALYTICS */}

          <section className="dashboard-modules" id="analytics">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-eyebrow">
                  LEARNING ANALYTICS
                </span>
                <h2>Natijalar markazi</h2>
                <p>O&apos;quv rivojlanishingizni real vaqtda kuzating.</p>
              </div>
            </div>

            <Link href="/dashboard/development" className="dashboard-module module-active">
              <div className="module-top">
                <span className="module-icon">✧</span>
                <span className="module-status-active">Faol</span>
              </div>
              <h3>Shaxsiy o&apos;sish tahlili</h3>
              <p>
                XP darajangiz, haftalik faollik, test natijalari va shaxsiy o&apos;quv rejangizni ochish uchun bosing.
              </p>
              <div className="module-bottom">
                <span className="module-status-active">Ochish</span>
                <span className="module-arrow">↗</span>
              </div>
            </Link>
          </section>

          {/* FOOTER */}

          <footer className="dashboard-footer">
            <span>© 2026 EDUVERSE</span>
            <span>POWERED BY FUTURE EDUCATION</span>
          </footer>

        </div>
      </div>
    </main>
  );
}