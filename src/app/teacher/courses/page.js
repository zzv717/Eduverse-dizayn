"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const initialForm = {
  title: "",
  description: "",
  category: "",
  level: "beginner",
};

const levelLabels = {
  beginner: "Boshlang‘ich",
  intermediate: "O‘rta",
  advanced: "Yuqori",
};

async function fetchTeacherCourses() {
  const response = await fetch("/api/courses", {
    cache: "no-store",
  });

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.error || "Kurslarni yuklab bo‘lmadi.");
    error.status = response.status;
    throw error;
  }

  return data.courses || [];
}

export default function TeacherCoursesPage() {
  const router = useRouter();

  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const loadCourses = useCallback(async () => {
    setLoading(true);

    try {
      const list = await fetchTeacherCourses();
      setCourses(list);
    } catch (error) {
      if (error.status === 401) {
        router.replace("/login");
        return;
      }
      if (error.status === 403) {
        router.replace("/dashboard");
        return;
      }
      setMessage(error.message);
      setSuccess(false);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let cancelled = false;

    async function initLoad() {
      try {
        const list = await fetchTeacherCourses();
        if (!cancelled) {
          setCourses(list);
        }
      } catch (error) {
        if (cancelled) return;
        if (error.status === 401) {
          router.replace("/login");
          return;
        }
        if (error.status === 403) {
          router.replace("/dashboard");
          return;
        }
        setMessage(error.message);
        setSuccess(false);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initLoad();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const publishedCount = courses.filter(
    (course) => course.isPublished
  ).length;

  const draftCount = courses.length - publishedCount;

  const filteredCourses = useMemo(() => {
    const query = search.trim().toLowerCase();

    return courses.filter((course) => {
      const matchesSearch =
        !query ||
        course.title.toLowerCase().includes(query) ||
        (course.category || "").toLowerCase().includes(query);

      const matchesFilter =
        filter === "all" ||
        (filter === "published" && course.isPublished) ||
        (filter === "draft" && !course.isPublished);

      return matchesSearch && matchesFilter;
    });
  }, [courses, search, filter]);

  function handleChange(e) {
    setForm((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setCreating(true);
    setMessage("");
    setSuccess(false);

    try {
      const response = await fetch("/api/courses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (response.status === 403) {
          router.replace("/dashboard");
          return;
        }
        throw new Error(data.error || "Kurs yaratilmadi.");
      }

      setForm(initialForm);
      setShowForm(false);
      setSuccess(true);
      setMessage("Kurs muvaffaqiyatli yaratildi!");

      await loadCourses();
    } catch (error) {
      setSuccess(false);
      setMessage(error.message);
    } finally {
      setCreating(false);
    }
  }

  const stats = [
    {
      title: "Jami kurslar",
      value: courses.length,
      icon: "📚",
      color: "from-blue-500/20 to-blue-500/5",
      border: "border-blue-400/20",
    },
    {
      title: "E’lon qilingan",
      value: publishedCount,
      icon: "🌐",
      color: "from-emerald-500/20 to-emerald-500/5",
      border: "border-emerald-400/20",
    },
    {
      title: "Qoralamalar",
      value: draftCount,
      icon: "📝",
      color: "from-amber-500/20 to-amber-500/5",
      border: "border-amber-400/20",
    },
  ];

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050b18] px-4 py-8 text-white sm:px-6 lg:px-10">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-600/15 blur-[130px]" />
        <div className="absolute -right-40 top-1/3 h-96 w-96 rounded-full bg-cyan-500/10 blur-[130px]" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-purple-600/10 blur-[130px]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:45px_45px]" />
      </div>

      <div className="relative mx-auto max-w-7xl">
        {/* HEADER */}
        <header className="mb-10 flex flex-wrap items-center justify-between gap-5">
          <div>
            <Link
              href="/dashboard"
              className="mb-6 inline-flex items-center gap-2 text-sm text-blue-400 transition hover:text-cyan-300"
            >
              <span>←</span>
              Dashboard
            </Link>

            <div className="flex items-center gap-2">
              <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-400" />
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-400">
                EDUVERSE / TEACHER STUDIO
              </p>
            </div>

            <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
              Mening kurslarim
              <span className="ml-2 text-cyan-400">.</span>
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">
              Bilimingizni kurslarga aylantiring va o‘quvchilar bilan ulashing.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowForm(!showForm);
              setMessage("");
            }}
            className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-3.5 font-bold shadow-lg shadow-blue-500/20 transition hover:-translate-y-1 hover:shadow-cyan-500/20"
          >
            {showForm ? "✕ Yopish" : "+ Yangi kurs"}
          </button>
        </header>

        {/* STATISTICS */}
        <section className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {stats.map((item) => (
            <div
              key={item.title}
              className={`rounded-2xl border ${item.border} bg-gradient-to-br ${item.color} p-6 backdrop-blur-xl transition hover:-translate-y-1`}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">{item.title}</p>
                <span className="text-2xl">{item.icon}</span>
              </div>

              <p className="mt-4 text-4xl font-black text-white">
                {loading ? "—" : item.value}
              </p>

              <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/5">
                <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-blue-500 to-cyan-400" />
              </div>
            </div>
          ))}
        </section>

        {/* MESSAGE */}
        {message && (
          <div
            role="status"
            className={`mb-6 flex items-center justify-between gap-3 rounded-xl border p-4 text-sm ${
              success
                ? "border-green-400/30 bg-green-400/10 text-green-300"
                : "border-red-400/30 bg-red-400/10 text-red-300"
            }`}
          >
            <span>
              {success ? "✓" : "!"} {message}
            </span>
            <button
              type="button"
              onClick={() => setMessage("")}
              aria-label="Xabarni yopish"
              className="rounded-md px-2 py-0.5 text-current opacity-80 transition hover:opacity-100"
            >
              ✕
            </button>
          </div>
        )}

        {/* CREATE COURSE FORM */}
        {showForm && (
          <section className="mb-10 rounded-3xl border border-cyan-400/20 bg-[#101f39]/80 p-6 shadow-2xl shadow-blue-950/30 backdrop-blur-xl sm:p-9">
            <div className="mb-7 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-[0.2em] text-cyan-400">
                  COURSE CREATOR
                </p>
                <h2 className="mt-2 text-2xl font-bold">
                  Yangi kurs yaratish
                </h2>
                <p className="mt-2 text-sm text-slate-400">
                  Kurs ma’lumotlarini kiriting.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Formani yopish"
                className="rounded-lg border border-white/10 px-3 py-2 text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Kurs nomi
                </label>
                <input
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  required
                  maxLength={180}
                  placeholder="Masalan: Python dasturlash"
                  className="w-full rounded-xl border border-white/10 bg-[#08152a] px-4 py-3 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/10"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Kurs tavsifi
                </label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  required
                  maxLength={5000}
                  rows={4}
                  placeholder="Kurs haqida batafsil ma'lumot..."
                  className="w-full resize-y rounded-xl border border-white/10 bg-[#08152a] px-4 py-3 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/10"
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Kategoriya
                  </label>
                  <input
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    required
                    maxLength={100}
                    placeholder="Masalan: Dasturlash"
                    className="w-full rounded-xl border border-white/10 bg-[#08152a] px-4 py-3 outline-none transition focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Kurs darajasi
                  </label>
                  <select
                    name="level"
                    value={form.level}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-white/10 bg-[#08152a] px-4 py-3 outline-none focus:border-cyan-400"
                  >
                    <option value="beginner">Boshlang‘ich</option>
                    <option value="intermediate">O‘rta</option>
                    <option value="advanced">Yuqori</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-4 font-bold shadow-lg shadow-blue-500/20 transition hover:brightness-110 disabled:opacity-50"
              >
                {creating ? "Yaratilmoqda..." : "Kursni yaratish →"}
              </button>

              <p className="text-center text-xs text-slate-500">
                Kurs dastlab qoralama holatida saqlanadi.
              </p>
            </form>
          </section>
        )}

        {/* COURSES */}
        <section>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">
                YOUR CONTENT
              </p>
              <h2 className="mt-2 text-2xl font-bold">Barcha kurslar</h2>
              <p className="mt-1 text-sm text-slate-500">
                Siz yaratgan ta’lim kurslari
              </p>
            </div>

            <button
              type="button"
              onClick={loadCourses}
              disabled={loading}
              className="rounded-xl border border-blue-400/20 bg-blue-500/5 px-4 py-2.5 text-sm text-cyan-300 transition hover:bg-blue-400/10 disabled:opacity-50"
            >
              ↻ {loading ? "Yuklanmoqda..." : "Yangilash"}
            </button>
          </div>

          {/* SEARCH AND FILTERS */}
          <div className="mb-7 flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#101f39]/60 p-4 backdrop-blur-xl md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-sm">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                ⌕
              </span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Kurs nomi yoki kategoriya..."
                aria-label="Kurslarni qidirish"
                className="w-full rounded-xl border border-white/10 bg-[#08152a] py-3 pl-11 pr-4 text-sm outline-none transition focus:border-cyan-400"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { id: "all", label: "Barchasi" },
                { id: "published", label: "E’lon qilingan" },
                { id: "draft", label: "Qoralamalar" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition ${
                    filter === item.id
                      ? "bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-500/20"
                      : "border border-white/10 bg-white/5 text-slate-400 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-blue-400/10 bg-[#101f39]/50 p-16 text-center text-slate-400">
              <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-cyan-400/20 border-t-cyan-400" />
              Kurslar yuklanmoqda...
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-blue-400/30 bg-[#101f39]/40 px-6 py-16 text-center">
              <div className="text-5xl">📚</div>
              <h3 className="mt-5 text-xl font-bold">
                {courses.length === 0
                  ? "Hozircha kurslar yo‘q"
                  : "Kurs topilmadi"}
              </h3>
              <p className="mt-2 text-sm text-slate-400">
                {courses.length === 0
                  ? "Birinchi kursingizni yaratishdan boshlang."
                  : "Qidiruv yoki filtrni o‘zgartirib ko‘ring."}
              </p>
              {courses.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setShowForm(true)}
                  className="mt-6 rounded-xl bg-blue-600 px-6 py-3 font-semibold transition hover:bg-cyan-500"
                >
                  + Kurs yaratish
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setFilter("all");
                  }}
                  className="mt-6 rounded-xl border border-blue-400/30 bg-blue-500/10 px-6 py-3 text-sm font-semibold text-cyan-300 transition hover:border-cyan-400/50"
                >
                  Filtrni tozalash
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredCourses.map((course, index) => (
                <article
                  key={course.id}
                  className="group relative overflow-hidden rounded-2xl border border-blue-400/20 bg-[#101f39]/75 p-6 shadow-xl shadow-blue-950/20 transition duration-300 hover:-translate-y-1 hover:border-cyan-400/50 hover:shadow-cyan-950/30"
                >
                  <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-blue-500/10 blur-3xl transition group-hover:bg-cyan-400/20" />

                  <div className="relative">
                    <div className="mb-5 flex items-center justify-between gap-2">
                      <span className="rounded-lg border border-cyan-400/20 bg-cyan-400/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
                        {levelLabels[course.level] || course.level}
                      </span>

                      <span
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          course.isPublished
                            ? "border border-green-400/20 bg-green-400/10 text-green-300"
                            : "border border-amber-400/20 bg-amber-400/10 text-amber-300"
                        }`}
                      >
                        {course.isPublished ? "● E’lon qilingan" : "● Qoralama"}
                      </span>
                    </div>

                    <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-blue-500/20 to-cyan-500/10 text-3xl shadow-lg shadow-blue-950/20">
                      📘
                    </div>

                    <p className="mb-2 text-xs font-bold uppercase tracking-widest text-blue-400">
                      COURSE {String(index + 1).padStart(2, "0")}
                    </p>

                    <h3 className="break-words text-2xl font-bold text-white transition group-hover:text-cyan-300">
                      {course.title}
                    </h3>

                    <p className="mt-3 min-h-12 break-words text-sm leading-6 text-slate-400">
                      {course.description}
                    </p>

                    <div className="mt-5 inline-flex rounded-lg border border-blue-400/10 bg-blue-500/10 px-3 py-2 text-xs font-medium text-blue-300">
                      {course.category}
                    </div>

                    <div className="mt-6 border-t border-white/10 pt-4">
                      <p className="text-xs text-slate-500">Yaratilgan sana</p>
                      <p className="mt-1 text-sm text-slate-300">
                        {course.createdAt
                          ? new Date(course.createdAt).toLocaleDateString(
                              "uz-UZ"
                            )
                          : "—"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        router.push(`/teacher/courses/${course.id}`);
                      }}
                      className="mt-5 w-full rounded-xl border border-blue-400/20 bg-blue-500/10 px-4 py-3 text-sm font-semibold text-cyan-300 transition hover:border-cyan-400/50 hover:bg-cyan-400/10"
                    >
                      Kursni ochish →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="mt-16 border-t border-white/10 py-6 text-center text-xs tracking-wider text-slate-600">
          EDUVERSE TEACHER STUDIO • TA’LIMNING YANGI OLAMI
        </footer>
      </div>
    </main>
  );
}