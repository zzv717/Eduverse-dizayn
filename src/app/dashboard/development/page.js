"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Flame,
  GraduationCap,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";

export default function StudentDevelopmentPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  const [newPlanTitle, setNewPlanTitle] = useState("");
  const [newPlanPriority, setNewPlanPriority] = useState("medium");
  const [planSubmitting, setPlanSubmitting] = useState(false);
  const [enrollingId, setEnrollingId] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  // API orqali ma'lumotlarni olish — state'ni o'zgartirmaydi.
  const loadDevelopmentData = useCallback(async () => {
    const res = await fetch("/api/student/development", {
      cache: "no-store",
    });

    if (res.status === 401) {
      router.push("/login");
      return null;
    }

    const json = await res.json();

    if (!res.ok || !json.success) {
      throw new Error(
        json.error || "Ma'lumotlarni yuklab bo'lmadi."
      );
    }

    return json.data;
  }, [router]);

  // Ma'lumotlarni qayta yuklash — event handlerlar uchun.
  const refreshDevelopmentData = useCallback(async () => {
    try {
      setError("");

      const nextData = await loadDevelopmentData();

      if (nextData) {
        setData(nextData);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Server bilan bog'lanishda xatolik yuz berdi."
      );
    } finally {
      setLoading(false);
    }
  }, [loadDevelopmentData]);

  // Dastlabki yuklash.
  useEffect(() => {
    let cancelled = false;

    async function loadInitialData() {
      try {
        const nextData = await loadDevelopmentData();

        if (!cancelled && nextData) {
          setError("");
          setData(nextData);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Server bilan bog'lanishda xatolik yuz berdi."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadInitialData();

    return () => {
      cancelled = true;
    };
  }, [loadDevelopmentData]);

  async function handleEnroll(courseId) {
    setEnrollingId(courseId);
    setActionMessage("");

    try {
      const res = await fetch("/api/student/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        setActionMessage(
          json.error || "Kursga yozilib bo'lmadi."
        );
      } else {
        setActionMessage(json.message);
        await refreshDevelopmentData();
      }
    } catch {
      setActionMessage("Kursga yozilishda xatolik yuz berdi.");
    } finally {
      setEnrollingId("");
    }
  }

  async function handleAddPlan(e) {
    e.preventDefault();

    if (!newPlanTitle.trim()) return;

    setPlanSubmitting(true);
    setActionMessage("");

    try {
      const res = await fetch("/api/student/development", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newPlanTitle.trim(),
          priority: newPlanPriority,
        }),
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setNewPlanTitle("");
        await refreshDevelopmentData();
      } else {
        setActionMessage(
          json.error || "Reja qo'shib bo'lmadi."
        );
      }
    } catch {
      setActionMessage("Reja qo'shishda xatolik yuz berdi.");
    } finally {
      setPlanSubmitting(false);
    }
  }

  async function handleTogglePlan(planId, currentStatus) {
    try {
      const res = await fetch("/api/student/development", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: planId,
          isCompleted: !currentStatus,
        }),
      });

      if (res.ok) {
        await refreshDevelopmentData();
      }
    } catch {
      setActionMessage("Rejani yangilashda xatolik yuz berdi.");
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#050b18] text-slate-100 flex items-center justify-center p-6">
        <div className="rounded-2xl border border-cyan-400/20 bg-white/5 backdrop-blur-xl px-8 py-6 text-center shadow-[0_0_40px_rgba(0,217,255,0.12)]">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#00d9ff] border-t-transparent" />
          <p className="text-sm text-cyan-200">
            Rivojlanish ko‘rsatkichlari yuklanmoqda...
          </p>
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="min-h-screen bg-[#050b18] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-white/5 backdrop-blur-xl p-6 text-center">
          <p className="text-rose-300 mb-4">
            {error || "Ma'lumot topilmadi."}
          </p>

          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl bg-[#3985ff] px-4 py-2 text-sm font-medium text-white hover:bg-[#3985ff]/90"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboardga qaytish
          </Link>
        </div>
      </main>
    );
  }

  const maxWeeklyTotal = Math.max(
    1,
    ...data.weeklyStats.map((d) => d.total)
  );

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050b18] text-slate-100 px-4 py-8 sm:px-8">
      {/* Orqa fon neon nurlari */}
      <div className="pointer-events-none fixed -top-32 -left-32 h-96 w-96 rounded-full bg-[#3985ff]/20 blur-[120px]" />
      <div className="pointer-events-none fixed bottom-0 right-0 h-96 w-96 rounded-full bg-[#00d9ff]/15 blur-[130px]" />

      <div className="relative mx-auto max-w-7xl space-y-6">
        {/* Yuqori navigatsiya */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-sm text-slate-200 backdrop-blur-md transition hover:border-[#00d9ff]/50 hover:text-[#00d9ff]"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>

            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-[#00d9ff]">
                EDUVERSE • STUDENT DEVELOPMENT
              </span>
              <h1 className="text-2xl font-bold text-white sm:text-3xl">
                Shaxsiy rivojlanish markazi
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-[#00d9ff]/30 bg-white/5 px-4 py-2.5 backdrop-blur-xl shadow-[0_0_25px_rgba(0,217,255,0.12)]">
            <Flame className="h-5 w-5 text-[#00d9ff]" />
            <div>
              <div className="text-xs text-slate-400">
                Joriy daraja
              </div>
              <div className="text-sm font-bold text-white">
                Level {data.xp.level} • {data.xp.totalXp} XP
              </div>
            </div>
          </div>
        </header>

        {actionMessage && (
          <div className="rounded-xl border border-[#00d9ff]/40 bg-[#00d9ff]/10 px-4 py-3 text-sm text-cyan-200">
            {actionMessage}
          </div>
        )}

        {/* 1. Umumiy rivojlanish va XP Level kartochkasi */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid gap-6 lg:grid-cols-3"
        >
          <div className="lg:col-span-2 rounded-3xl border border-[#3985ff]/30 bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-6 backdrop-blur-xl shadow-[0_0_35px_rgba(57,133,255,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#00d9ff]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Umumiy o‘sish ko‘rsatkichi
                </span>

                <h2 className="mt-1 text-xl font-semibold text-white">
                  Ta&apos;limdagi umumiy rivojlanishingiz
                </h2>
              </div>

              <div className="text-4xl font-extrabold text-[#00d9ff]">
                {data.overallProgress}%
              </div>
            </div>

            <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-900/90 border border-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#3985ff] to-[#00d9ff] transition-all duration-700 shadow-[0_0_15px_rgba(0,217,255,0.6)]"
                style={{ width: `${data.overallProgress}%` }}
              />
            </div>

            <p className="mt-3 text-xs text-slate-400">
              Ushbu foiz yozilgan kurslardagi tugatilgan darslar,
              topshiriqlar va test natijalaringiz asosida real vaqtda
              hisoblanadi.
            </p>
          </div>

          <div className="rounded-3xl border border-[#00d9ff]/30 bg-white/[0.05] p-6 backdrop-blur-xl">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                XP va Level tizimi
              </span>
              <span className="rounded-full bg-[#3985ff]/20 border border-[#3985ff]/40 px-3 py-0.5 text-xs font-bold text-[#00d9ff]">
                LVL {data.xp.level}
              </span>
            </div>

            <div className="text-2xl font-bold text-white">
              {data.xp.totalXp} XP
            </div>

            <p className="text-xs text-slate-400 mt-1">
              Keyingi levelgacha:{" "}
              {data.xp.xpPerLevel - data.xp.currentLevelXp} XP qoldi
            </p>

            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-900 border border-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-[#3985ff]"
                style={{
                  width: `${data.xp.levelProgressPercent}%`,
                }}
              />
            </div>

            <div className="mt-2 flex justify-between text-[11px] text-slate-400">
              <span>{data.xp.currentLevelXp} XP</span>
              <span>{data.xp.xpPerLevel} XP</span>
            </div>
          </div>
        </motion.section>

        {/* 2. 5 ta asosiy KPI kartochka */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Yozilgan kurslar</span>
              <GraduationCap className="h-4 w-4 text-[#3985ff]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {data.summary.enrolledCoursesCount}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              Faol ta&apos;lim yo‘nalishlari
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Tugatilgan darslar</span>
              <BookOpen className="h-4 w-4 text-[#00d9ff]" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {data.summary.completedLessonsCount}
              <span className="text-sm font-normal text-slate-400">
                {" "}
                / {data.summary.totalEnrolledLessons}
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-400">
              O‘zlashtirilgan mavzular
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Bajarilgan topshiriqlar</span>
              <ClipboardCheck className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {data.summary.completedAssignmentsCount}
              <span className="text-sm font-normal text-slate-400">
                {" "}
                / {data.summary.totalAssignmentsCount}
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-400">
              Topshirilgan amaliy ishlar
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>O‘rtacha test natijasi</span>
              <TrendingUp className="h-4 w-4 text-violet-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {data.summary.quizAttemptsCount > 0
                ? `${data.summary.averageQuizScore}%`
                : "0%"}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              Jami urinishlar: {data.summary.quizAttemptsCount} ta
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>O‘qish seriyasi</span>
              <Flame className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {data.summary.streakDays ?? 0} kun
            </div>
            <div className="mt-1 text-xs text-slate-400">
              Ketma-ket faol kunlar
            </div>
          </div>
        </section>

        {/* 3. Kurslar progressi va Haftalik statistika */}
        <section className="grid gap-6 lg:grid-cols-2">
          {/* Kurslar bo'yicha progress */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-[#00d9ff]" />
              Har bir kurs bo‘yicha progress
            </h3>

            {data.courseProgress.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-4 text-sm text-slate-400">
                Siz hali birorta kursga yozilmagansiz. Pastdagi
                &ldquo;Mavjud kurslar&rdquo; bo‘limidan kurs tanlab
                boshlashingiz mumkin.
              </p>
            ) : (
              <div className="space-y-4">
                {data.courseProgress.map((course) => (
                  <div
                    key={course.courseId}
                    className="rounded-2xl border border-white/10 bg-slate-950/50 p-4"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div>
                        <div className="font-medium text-white">
                          {course.title}
                        </div>
                        <div className="text-xs text-slate-400">
                          {course.category} • {course.level}
                        </div>
                      </div>
                      <span className="text-sm font-bold text-[#00d9ff]">
                        {course.progressPercent}%
                      </span>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#3985ff] to-[#00d9ff]"
                        style={{
                          width: `${course.progressPercent}%`,
                        }}
                      />
                    </div>

                    <div className="mt-1.5 text-xs text-slate-400">
                      {course.completedLessons} / {course.totalLessons} ta
                      dars tugatildi
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Haftalik o'qish statistikasi */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[#3985ff]" />
              Haftalik o‘qish statistikasi (oxirgi 7 kun)
            </h3>

            <div className="flex h-48 items-end justify-between gap-2 pt-4">
              {data.weeklyStats.map((item) => {
                const heightPercent = Math.round(
                  (item.total / maxWeeklyTotal) * 100
                );

                return (
                  <div
                    key={item.date}
                    className="flex flex-1 flex-col items-center gap-2"
                  >
                    <span className="text-xs font-semibold text-cyan-300">
                      {item.total}
                    </span>

                    <div className="relative flex h-32 w-full max-w-[40px] items-end rounded-xl bg-slate-900/80 border border-white/5 p-1">
                      <div
                        className="w-full rounded-lg bg-gradient-to-t from-[#3985ff] to-[#00d9ff] transition-all duration-500"
                        style={{
                          height: `${
                            item.total > 0
                              ? Math.max(12, heightPercent)
                              : 4
                          }%`,
                          opacity: item.total > 0 ? 1 : 0.25,
                        }}
                      />
                    </div>

                    <span className="text-xs text-slate-400">
                      {item.day}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className="mt-3 text-xs text-slate-400">
              Har bir ustun o‘sha kuni tugatilgan dars, topshiriq va
              testlar sonini ko‘rsatadi.
            </p>
          </div>
        </section>

        {/* 4. Kuchli va zaif tomonlar + Test natijalari */}
        <section className="grid gap-6 lg:grid-cols-3">
          {/* Kuchli tomonlar */}
          <div className="rounded-3xl border border-emerald-400/20 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="text-base font-semibold text-white mb-3 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-400" />
              Kuchli tomonlar
            </h3>

            {data.strengths.length === 0 ? (
              <p className="text-sm text-slate-400">
                Hali yetarli test yoki dars natijasi to‘planmagan.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.strengths.map((item, idx) => (
                  <div
                    key={`${item.topic}-${idx}`}
                    className="flex items-center justify-between rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">
                        {item.topic}
                      </div>
                      <div className="text-[11px] text-emerald-300/80">
                        {item.source}
                      </div>
                    </div>
                    <span className="text-sm font-bold text-emerald-300">
                      {item.averageScore}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Zaif tomonlar */}
          <div className="rounded-3xl border border-amber-400/20 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="text-base font-semibold text-white mb-3 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-400" />
              Rivojlantirish kerak
            </h3>

            {data.weaknesses.length === 0 ? (
              <p className="text-sm text-slate-400">
                Hozircha zaif mavzu aniqlanmadi.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.weaknesses.map((item, idx) => (
                  <div
                    key={`${item.topic}-${idx}`}
                    className="flex items-center justify-between rounded-xl border border-amber-400/20 bg-amber-500/10 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">
                        {item.topic}
                      </div>
                      <div className="text-[11px] text-amber-300/80">
                        {item.source}
                      </div>
                    </div>
                    <span className="text-sm font-bold text-amber-300">
                      {item.averageScore}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Test natijalari */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="text-base font-semibold text-white mb-3 flex items-center gap-2">
              <Target className="h-5 w-5 text-[#00d9ff]" />
              Oxirgi test natijalari
            </h3>

            {data.quizResults.length === 0 ? (
              <p className="text-sm text-slate-400">
                Hali birorta test topshirilmagan.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.quizResults.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/50 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">
                        {q.title}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {q.topic} • {q.correctCount}/{q.totalCount} to‘g‘ri
                      </div>
                    </div>
                    <span className="text-sm font-bold text-[#00d9ff]">
                      {q.score}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 5. Yutuqlar va Shaxsiy o'quv rejasi */}
        <section className="grid gap-6 lg:grid-cols-2">
          {/* Yutuqlar */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Award className="h-5 w-5 text-[#00d9ff]" />
              Yutuqlar va badge&apos;lar
            </h3>

            {data.achievements.length === 0 ? (
              <p className="text-sm text-slate-400">
                Kursga yozilib, birinchi darsni tugatganingizda ilk
                badge&apos;laringiz ochiladi.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {data.achievements.map((badge) => (
                  <div
                    key={badge.id}
                    className="rounded-2xl border border-[#00d9ff]/30 bg-[#00d9ff]/5 p-4"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-white">
                        {badge.title}
                      </span>
                      <span className="text-xs font-bold text-[#00d9ff]">
                        +{badge.xpReward} XP
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">
                      {badge.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Shaxsiy o'quv rejasi */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#3985ff]" />
              Shaxsiy o‘quv rejasi
            </h3>

            <form
              onSubmit={handleAddPlan}
              className="flex flex-wrap gap-2 mb-4"
            >
              <input
                type="text"
                value={newPlanTitle}
                onChange={(e) => setNewPlanTitle(e.target.value)}
                placeholder="Masalan: Python sikllarini takrorlash..."
                className="flex-1 min-w-[200px] rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#00d9ff] focus:outline-none"
              />

              <select
                value={newPlanPriority}
                onChange={(e) => setNewPlanPriority(e.target.value)}
                className="rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-sm text-slate-200 focus:border-[#00d9ff] focus:outline-none"
              >
                <option value="high">Muhim</option>
                <option value="medium">O‘rta</option>
                <option value="low">Oddiy</option>
              </select>

              <button
                type="submit"
                disabled={planSubmitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3985ff] to-[#00d9ff] px-4 py-2 text-sm font-semibold text-slate-950 transition hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Qo‘shish
              </button>
            </form>

            {data.studyPlans.length === 0 ? (
              <p className="text-sm text-slate-400">
                Hozircha reja bandlari yo‘q. Yuqoridan o‘zingizga maqsad
                qo‘shing.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.studyPlans.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() =>
                      handleTogglePlan(plan.id, plan.isCompleted)
                    }
                    className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-slate-950/50 px-3.5 py-2.5 text-left transition hover:border-[#00d9ff]/40"
                  >
                    <div className="flex items-center gap-2.5">
                      {plan.isCompleted ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="h-4 w-4 text-slate-400 shrink-0" />
                      )}

                      <span
                        className={`text-sm ${
                          plan.isCompleted
                            ? "line-through text-slate-500"
                            : "text-white"
                        }`}
                      >
                        {plan.title}
                      </span>
                    </div>

                    <span className="text-[11px] uppercase tracking-wider text-slate-400">
                      {plan.priority}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 6. Mavjud e'lon qilingan kurslar */}
        {data.availableCourses.length > 0 && (
          <section className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="text-lg font-semibold text-white mb-4">
              Yozilish uchun mavjud kurslar
            </h3>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.availableCourses.map((course) => (
                <div
                  key={course.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/10 bg-slate-950/60 p-4"
                >
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-[#00d9ff]">
                      {course.category} • {course.level}
                    </span>

                    <h4 className="mt-1 font-semibold text-white">
                      {course.title}
                    </h4>

                    <p className="mt-1 text-xs text-slate-400 line-clamp-2">
                      {course.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={enrollingId === course.id}
                    onClick={() => handleEnroll(course.id)}
                    className="mt-4 w-full rounded-xl border border-[#3985ff]/50 bg-[#3985ff]/20 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-[#3985ff]/35 disabled:opacity-50"
                  >
                    {enrollingId === course.id
                      ? "Yozilmoqda..."
                      : "Kursga yozilish"}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}