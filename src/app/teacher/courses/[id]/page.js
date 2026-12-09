"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

const levelLabels = {
  beginner: "Boshlang‘ich",
  intermediate: "O‘rta",
  advanced: "Yuqori",
};

async function fetchCourseDetailData(courseId) {
  const courseResponse = await fetch(
    `/api/courses/${encodeURIComponent(courseId)}`,
    { cache: "no-store" }
  );

  if (courseResponse.status === 401) {
    return { redirect: "/login" };
  }

  if (courseResponse.status === 403) {
    return { redirect: "/dashboard" };
  }

  const courseData = await courseResponse.json().catch(() => ({}));

  if (courseResponse.status === 400) {
    throw new Error(courseData.error || "Kurs ID formati noto‘g‘ri.");
  }

  if (courseResponse.status === 404) {
    throw new Error(
      courseData.error || "Kurs topilmadi yoki sizga tegishli emas."
    );
  }

  if (!courseResponse.ok || !courseData.success || !courseData.course) {
    throw new Error(courseData.error || "Kursni yuklab bo‘lmadi.");
  }

  const lessonsResponse = await fetch(
    `/api/lessons?courseId=${encodeURIComponent(courseId)}`,
    { cache: "no-store" }
  );

  if (lessonsResponse.status === 401) {
    return { redirect: "/login" };
  }

  if (lessonsResponse.status === 403) {
    return { redirect: "/dashboard" };
  }

  const lessonsData = await lessonsResponse.json().catch(() => ({}));

  if (!lessonsResponse.ok || !lessonsData.success) {
    throw new Error(lessonsData.error || "Darslarni yuklab bo‘lmadi.");
  }

  return {
    course: courseData.course,
    lessons: lessonsData.lessons || [],
  };
}

export default function CourseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const rawId = params?.id;
  const courseId = Array.isArray(rawId) ? rawId[0] : rawId || "";

  const [lessons, setLessons] = useState([]);
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const loadData = useCallback(async () => {
    if (!courseId) {
      setError("Kurs ID si ko‘rsatilmagan.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const result = await fetchCourseDetailData(courseId);

      if (result.redirect) {
        router.replace(result.redirect);
        return;
      }

      setCourse(result.course);
      setLessons(result.lessons);
    } catch (err) {
      setCourse(null);
      setLessons([]);
      setError(err.message || "Ma’lumotlarni yuklashda xatolik.");
    } finally {
      setLoading(false);
    }
  }, [courseId, router]);

  useEffect(() => {
    if (!courseId) return;

    let cancelled = false;

    async function initLoad() {
      try {
        const result = await fetchCourseDetailData(courseId);

        if (cancelled) return;

        if (result.redirect) {
          router.replace(result.redirect);
          return;
        }

        setCourse(result.course);
        setLessons(result.lessons);
        setError("");
      } catch (err) {
        if (cancelled) return;
        setCourse(null);
        setLessons([]);
        setError(err.message || "Ma’lumotlarni yuklashda xatolik.");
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
  }, [courseId, router]);

  async function handleAddLesson(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!courseId) {
      setError("Kurs ID si ko‘rsatilmagan.");
      return;
    }

    if (!title.trim() || !content.trim()) {
      setError("Dars nomi va mazmunini kiriting.");
      return;
    }

    try {
      setSaving(true);

      const response = await fetch("/api/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId,
          title: title.trim(),
          content: content.trim(),
        }),
      });

      if (response.status === 401) {
        router.replace("/login");
        return;
      }

      if (response.status === 403) {
        router.replace("/dashboard");
        return;
      }

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Dars qo‘shilmadi.");
      }

      setTitle("");
      setContent("");
      setShowForm(false);
      setMessage("Dars muvaffaqiyatli qo‘shildi!");
      await loadData();
    } catch (err) {
      setError(err.message || "Dars qo‘shishda xatolik yuz berdi.");
    } finally {
      setSaving(false);
    }
  }

  if (loading && courseId) {
    return (
      <main className="min-h-screen bg-[#050b18] text-white grid place-items-center">
        <p className="text-blue-300 animate-pulse">Yuklanmoqda...</p>
      </main>
    );
  }

  if (!courseId || !course) {
    return (
      <main className="min-h-screen bg-[#050b18] text-white px-4 py-8 md:px-8">
        <div className="max-w-3xl mx-auto">
          <Link
            href="/teacher/courses"
            className="text-blue-300 hover:text-cyan-300 transition"
          >
            ← Kurslar ro‘yxatiga qaytish
          </Link>

          <div className="mt-8 rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-red-200">
            <h1 className="text-xl font-bold mb-2">Kurs ochilmadi</h1>
            <p className="text-sm text-red-300">
              {error || "Kurs topilmadi yoki noto‘g‘ri manzil kiritilgan."}
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#050b18] text-white px-4 py-8 md:px-8">
      <div className="max-w-5xl mx-auto">
        <Link
          href="/teacher/courses"
          className="text-blue-300 hover:text-cyan-300 transition"
        >
          ← Kurslar ro‘yxatiga qaytish
        </Link>

        <header className="mt-8 mb-8">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-cyan-400 text-sm font-semibold tracking-widest uppercase">
              EDUVERSE / COURSE
            </p>
            <span
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                course.isPublished
                  ? "border border-green-400/25 bg-green-400/10 text-green-300"
                  : "border border-amber-400/25 bg-amber-400/10 text-amber-300"
              }`}
            >
              {course.isPublished ? "E’lon qilingan" : "Qoralama"}
            </span>
            {course.category && (
              <span className="rounded-lg border border-blue-400/20 bg-blue-500/10 px-2.5 py-1 text-xs text-blue-300">
                {course.category} • {levelLabels[course.level] || course.level}
              </span>
            )}
          </div>

          <h1 className="text-3xl md:text-4xl font-bold mt-3">
            {course.title}
          </h1>

          <p className="text-slate-400 mt-3">{course.description}</p>
        </header>

        {error && (
          <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-300">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-green-300">
            {message}
          </div>
        )}

        <section className="rounded-2xl border border-blue-400/20 bg-[#0b1730]/80 p-5 md:p-7 shadow-xl shadow-blue-950/30">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold">Kurs darslari</h2>
              <p className="text-slate-400 text-sm mt-2">
                Jami {lessons.length} ta dars
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowForm(!showForm)}
              className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-3 font-semibold hover:brightness-110 transition"
            >
              {showForm ? "Bekor qilish" : "+ Yangi dars"}
            </button>
          </div>

          {showForm && (
            <form
              onSubmit={handleAddLesson}
              className="mt-7 rounded-xl border border-cyan-400/20 bg-[#071225] p-5 space-y-4"
            >
              <h3 className="text-xl font-semibold">Yangi dars yaratish</h3>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Dars nomi
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={180}
                  placeholder="Masalan: Python asoslari"
                  className="w-full rounded-xl border border-blue-400/20 bg-[#0b1730] px-4 py-3 outline-none focus:border-cyan-400"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Dars mazmuni
                </label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  maxLength={50000}
                  rows={7}
                  placeholder="Dars matnini shu yerga yozing..."
                  className="w-full rounded-xl border border-blue-400/20 bg-[#0b1730] px-4 py-3 outline-none focus:border-cyan-400 resize-y"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-cyan-500 px-6 py-3 font-semibold text-[#03111f] disabled:opacity-50"
              >
                {saving ? "Saqlanmoqda..." : "Darsni saqlash"}
              </button>
            </form>
          )}

          <div className="mt-7 space-y-4">
            {lessons.length === 0 ? (
              <div className="rounded-xl border border-dashed border-blue-400/30 bg-[#071225]/70 p-10 text-center">
                <div className="text-4xl mb-4">📚</div>
                <h3 className="text-xl font-semibold">
                  Hozircha darslar mavjud emas
                </h3>
                <p className="text-slate-400 mt-2">
                  Birinchi darsingizni yaratishdan boshlang.
                </p>
              </div>
            ) : (
              lessons.map((lesson) => (
                <article
                  key={lesson.id}
                  className="rounded-xl border border-blue-400/20 bg-[#071225]/80 p-5 hover:border-cyan-400/50 transition"
                >
                  <div className="flex items-start gap-4">
                    <div className="h-11 w-11 shrink-0 rounded-xl bg-blue-500/20 text-cyan-300 grid place-items-center font-bold">
                      {lesson.position}
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-semibold text-lg">
                        {lesson.title}
                      </h3>
                      <p className="text-slate-400 text-sm mt-2 whitespace-pre-wrap break-words">
                        {lesson.content}
                      </p>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
}