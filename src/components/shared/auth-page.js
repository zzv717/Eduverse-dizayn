"use client";

import { useEffect, useState } from "react";
import { getSavedLanguage, saveLanguage } from "@/lib/language.js";
import Link from "next/link";
import { useRouter } from "next/navigation";

const translations = {
  uz: {
    brand: "Ta'limdagi keyingi qadamingiz shu yerdan boshlanadi.",
    description:
      "O'rganing, rivojlaning va imkoniyatlaringizni bir platformada kengaytiring.",
    benefit1: "Shaxsiy ta'lim muhiti",
    benefit2: "Bilim va natijalarni kuzatish",
    benefit3: "Barcha imkoniyatlar bir joyda",
    welcome: "Xush kelibsiz",
    loginTitle: "Hisobingizga kiring",
    registerTitle: "Yangi hisob yarating",
    loginDescription:
      "Eduverse platformasiga kirish uchun ma'lumotlaringizni kiriting.",
    registerDescription:
      "Eduverse bilan ta'lim sayohatingizni boshlang.",
    name: "To'liq ismingiz",
    role: "Platformadagi rolingiz",
    student: "O'quvchi",
    teacher: "O'qituvchi",
    institution: "Ta'lim muassasasi vakili",
    email: "Elektron pochta",
    password: "Parol",
    confirmPassword: "Parolni tasdiqlang",
    passwordHint: "Kamida 8 ta belgidan foydalaning.",
    showPassword: "Parolni ko'rsatish",
    hidePassword: "Parolni yashirish",
    show: "Ko'rsatish",
    hide: "Yashirish",
    loginButton: "Kirish",
    registerButton: "Hisob yaratish",
    noAccount: "Hisobingiz yo'qmi?",
    hasAccount: "Hisobingiz bormi?",
    registerLink: "Ro'yxatdan o'tish",
    loginLink: "Kirish",
    mismatch: "Parollar bir xil emas. Qayta tekshiring.",
    passwordLength: "Parol kamida 8 ta belgidan iborat bo'lishi kerak.",
    passwordTooLong: "Parol juda uzun. Uni qisqartiring.",
    footer: "Eduverse — ta'lim uchun yagona raqamli makon.",
    back: "Bosh sahifaga qaytish",
    language: "Tilni tanlang",
  },

  ru: {
    brand: "Ваш следующий шаг в образовании начинается здесь.",
    description:
      "Учитесь, развивайтесь и расширяйте возможности на одной платформе.",
    benefit1: "Персональная учебная среда",
    benefit2: "Отслеживание знаний и результатов",
    benefit3: "Все возможности в одном месте",
    welcome: "Добро пожаловать",
    loginTitle: "Войдите в аккаунт",
    registerTitle: "Создайте аккаунт",
    loginDescription:
      "Введите данные для входа на платформу Eduverse.",
    registerDescription:
      "Начните свой образовательный путь с Eduverse.",
    name: "Ваше полное имя",
    role: "Ваша роль на платформе",
    student: "Ученик",
    teacher: "Учитель",
    institution: "Представитель учебного заведения",
    email: "Электронная почта",
    password: "Пароль",
    confirmPassword: "Подтвердите пароль",
    passwordHint: "Используйте не менее 8 символов.",
    showPassword: "Показать пароль",
    hidePassword: "Скрыть пароль",
    show: "Показать",
    hide: "Скрыть",
    loginButton: "Войти",
    registerButton: "Создать аккаунт",
    noAccount: "Нет аккаунта?",
    hasAccount: "Уже есть аккаунт?",
    registerLink: "Регистрация",
    loginLink: "Войти",
    mismatch: "Пароли не совпадают. Проверьте их ещё раз.",
    passwordLength: "Пароль должен содержать не менее 8 символов.",
    passwordTooLong: "Пароль слишком длинный.",
    footer: "Eduverse — единое цифровое пространство для образования.",
    back: "Вернуться на главную",
    language: "Выбрать язык",
  },

  en: {
    brand: "Your next step in education starts right here.",
    description:
      "Learn, grow and expand your possibilities on one platform.",
    benefit1: "Personal learning environment",
    benefit2: "Track knowledge and progress",
    benefit3: "Everything in one place",
    welcome: "Welcome",
    loginTitle: "Sign in to your account",
    registerTitle: "Create a new account",
    loginDescription:
      "Enter your details to access the Eduverse platform.",
    registerDescription:
      "Start your learning journey with Eduverse.",
    name: "Full name",
    role: "Your platform role",
    student: "Student",
    teacher: "Teacher",
    institution: "School representative",
    email: "Email address",
    password: "Password",
    confirmPassword: "Confirm password",
    passwordHint: "Use at least 8 characters.",
    showPassword: "Show password",
    hidePassword: "Hide password",
    show: "Show",
    hide: "Hide",
    loginButton: "Sign in",
    registerButton: "Create account",
    noAccount: "Don't have an account?",
    hasAccount: "Already have an account?",
    registerLink: "Sign up",
    loginLink: "Sign in",
    mismatch: "Passwords do not match. Please check them.",
    passwordLength: "Password must contain at least 8 characters.",
    passwordTooLong: "Password is too long.",
    footer: "Eduverse — one digital space for education.",
    back: "Back to home",
    language: "Select language",
  },
};

// API javoblari
const apiMessages = {
  uz: {
    registerSuccess: "Hisob muvaffaqiyatli yaratildi!",
    loginSuccess: "Tizimga muvaffaqiyatli kirdingiz!",
    invalid: "Kiritilgan ma'lumotlarni tekshiring.",
    wrongCredentials: "Email yoki parol noto'g'ri.",
    exists: "Bu email bilan hisob allaqachon mavjud.",
    role: "Bu rol uchun administrator tasdig'i talab qilinadi. Hozircha o'quvchini tanlang.",
    server: "Serverda xatolik yuz berdi.",
    network: "Server bilan bog'lanib bo'lmadi.",
    notFound: "API manzili topilmadi. Serverni tekshiring.",
    loading: "Yuborilmoqda...",
  },

  ru: {
    registerSuccess: "Аккаунт успешно создан!",
    loginSuccess: "Вы успешно вошли в систему!",
    invalid: "Проверьте введённые данные.",
    wrongCredentials: "Неверный email или пароль.",
    exists: "Аккаунт с таким email уже существует.",
    role: "Для этой роли требуется подтверждение администратора.",
    server: "Ошибка сервера.",
    network: "Не удалось связаться с сервером.",
    notFound: "API не найден. Проверьте сервер.",
    loading: "Отправка...",
  },

  en: {
    registerSuccess: "Account created successfully!",
    loginSuccess: "You have successfully signed in!",
    invalid: "Please check your information.",
    wrongCredentials: "Incorrect email or password.",
    exists: "An account with this email already exists.",
    role: "This role requires administrator approval.",
    server: "A server error occurred.",
    network: "Could not connect to the server.",
    notFound: "API endpoint was not found.",
    loading: "Submitting...",
  },
};

function getApiErrorMessage(status, language) {
  const messages = apiMessages[language] || apiMessages.uz;

  switch (status) {
    case 400:
      return messages.invalid;

    case 401:
      return messages.wrongCredentials;

    case 403:
      return messages.role;

    case 409:
      return messages.exists;

    case 404:
      return messages.notFound;

    default:
      return status >= 500
        ? messages.server
        : messages.invalid;
  }
}

export default function AuthPage({ mode = "login" }) {
  const isRegister = mode === "register";
  const router = useRouter();

  // STATES
  const [language, setLanguage] = useState("uz");
  useEffect(() => {
    const saved = getSavedLanguage();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLanguage(saved);
    saveLanguage(saved);
  }, []);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const t = translations[language];
  const messages = apiMessages[language];

  // LANGUAGE CHANGE
  function handleLanguageChange(event) {
    const nextLanguage = event.target.value;
    setLanguage(nextLanguage);
    saveLanguage(nextLanguage);
    setFeedback(null);
  }

  // AUTHENTICATION SUBMIT
  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting) return;

    setFeedback(null);

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    const email = String(form.get("email") || "")
      .trim()
      .toLowerCase();

    const password = String(form.get("password") || "");

    // CLIENT-SIDE VALIDATION
    if (password.length < 8) {
      setFeedback({
        type: "error",
        message: t.passwordLength,
      });
      return;
    }

    // Bcrypt 72-byte limit
    if (new TextEncoder().encode(password).length > 72) {
      setFeedback({
        type: "error",
        message: t.passwordTooLong,
      });
      return;
    }

    // REGISTER VALIDATION
    if (isRegister) {
      const confirmPassword = String(
        form.get("confirmPassword") || ""
      );

      if (password !== confirmPassword) {
        setFeedback({
          type: "error",
          message: t.mismatch,
        });
        return;
      }
    }

    // REQUEST PAYLOAD
    const payload = isRegister
      ? {
          name: String(form.get("name") || "").trim(),
          role: String(form.get("role") || "student"),
          email,
          password,
          confirmPassword: String(
            form.get("confirmPassword") || ""
          ),
        }
      : {
          email,
          password,
        };

    const endpoint = isRegister
      ? "/api/register"
      : "/api/login";

    setIsSubmitting(true);

    try {
      // SEND REQUEST TO BACKEND
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify(payload),
      });

      const result = await response.json().catch(() => null);

      // HANDLE SERVER ERRORS
      if (!response.ok) {
        setFeedback({
          type: "error",
          message: getApiErrorMessage(
            response.status,
            language
          ),
        });
        return;
      }

      // VERIFY EXPECTED API RESPONSE
      if (!result || result.success !== true) {
        setFeedback({
          type: "error",
          message: messages.server,
        });
        return;
      }

      // SUCCESS
      setFeedback({
        type: "success",
        message: isRegister
          ? messages.registerSuccess
          : messages.loginSuccess,
      });

      formElement.reset();

      setShowPassword(false);
      setShowConfirmPassword(false);

      // Open protected dashboard after successful authentication.
      router.replace("/dashboard");
    } catch (error) {
      console.error("EDUVERSE AUTH ERROR:", error);

      setFeedback({
        type: "error",
        message: messages.network,
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      {/* BACK TO HOME */}
      <Link
        href="/"
        className="auth-back"
        aria-label={t.back}
      >
        <span aria-hidden="true">←</span>
        Eduverse
      </Link>

      <div className="auth-layout">
        {/* LEFT SHOWCASE */}
        <section
          className="auth-showcase"
          aria-label="Eduverse introduction"
        >
          <div className="auth-logo">
            <span className="brand-icon">E</span>

            <span>
              Edu<span className="brand-accent">verse</span>
            </span>
          </div>

          <div className="auth-showcase-content">
            <span className="auth-eyebrow">
              EDUVERSE PLATFORM
            </span>

            <h1>{t.brand}</h1>

            <p>{t.description}</p>

            <div className="auth-benefits">
              <div>
                <span aria-hidden="true">✦</span>
                {t.benefit1}
              </div>

              <div>
                <span aria-hidden="true">✦</span>
                {t.benefit2}
              </div>

              <div>
                <span aria-hidden="true">✦</span>
                {t.benefit3}
              </div>
            </div>
          </div>

          <div
            className="auth-decoration auth-decoration-one"
            aria-hidden="true"
          />

          <div
            className="auth-decoration auth-decoration-two"
            aria-hidden="true"
          />

          <div className="auth-showcase-footer">
            © 2026 Eduverse
          </div>
        </section>

        {/* AUTHENTICATION FORM */}
        <section className="auth-card-wrap">
          <div className="auth-card">
            {/* LANGUAGE SELECTOR */}
            <div className="auth-card-top">
              <span>{t.welcome}</span>

              <select
                className="auth-language"
                value={language}
                onChange={handleLanguageChange}
                aria-label={t.language}
                disabled={isSubmitting}
              >
                <option value="uz">UZ</option>
                <option value="ru">RU</option>
                <option value="en">EN</option>
              </select>
            </div>

            {/* TITLE */}
            <h2>
              {isRegister
                ? t.registerTitle
                : t.loginTitle}
            </h2>

            <p className="auth-card-description">
              {isRegister
                ? t.registerDescription
                : t.loginDescription}
            </p>

            {/* FORM */}
            <form
              className="auth-form"
              onSubmit={handleSubmit}
              noValidate={false}
            >
              {/* FULL NAME */}
              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="auth-name">
                    {t.name}
                  </label>

                  <input
                    id="auth-name"
                    name="name"
                    type="text"
                    placeholder={t.name}
                    autoComplete="name"
                    minLength={2}
                    maxLength={160}
                    required
                    disabled={isSubmitting}
                  />
                </div>
              )}

              {/* USER ROLE */}
              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="auth-role">
                    {t.role}
                  </label>

                  <select
                    id="auth-role"
                    name="role"
                    className="auth-role-select"
                    defaultValue="student"
                    required
                    disabled={isSubmitting}
                  >
                    <option value="student">
                      {t.student}
                    </option>

                    <option value="teacher">
                      {t.teacher}
                    </option>

                    <option value="institution">
                      {t.institution}
                    </option>
                  </select>
                </div>
              )}

              {/* EMAIL */}
              <div className="auth-field">
                <label htmlFor="auth-email">
                  {t.email}
                </label>

                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  placeholder="example@email.com"
                  autoComplete="email"
                  maxLength={254}
                  required
                  disabled={isSubmitting}
                />
              </div>

              {/* PASSWORD */}
              <div className="auth-field">
                <label htmlFor="auth-password">
                  {t.password}
                </label>

                <div className="auth-password-control">
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    autoComplete={
                      isRegister
                        ? "new-password"
                        : "current-password"
                    }
                    minLength={8}
                    maxLength={128}
                    required
                    disabled={isSubmitting}
                  />

                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() =>
                      setShowPassword((value) => !value)
                    }
                    aria-label={
                      showPassword
                        ? t.hidePassword
                        : t.showPassword
                    }
                    aria-pressed={showPassword}
                    disabled={isSubmitting}
                  >
                    {showPassword ? t.hide : t.show}
                  </button>
                </div>

                {isRegister && (
                  <small className="auth-field-hint">
                    {t.passwordHint}
                  </small>
                )}
              </div>

              {/* CONFIRM PASSWORD */}
              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="auth-confirm">
                    {t.confirmPassword}
                  </label>

                  <div className="auth-password-control">
                    <input
                      id="auth-confirm"
                      name="confirmPassword"
                      type={
                        showConfirmPassword
                          ? "text"
                          : "password"
                      }
                      placeholder="••••••••"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      required
                      disabled={isSubmitting}
                    />

                    <button
                      type="button"
                      className="auth-password-toggle"
                      onClick={() =>
                        setShowConfirmPassword((value) => !value)
                      }
                      aria-label={
                        showConfirmPassword
                          ? t.hidePassword
                          : t.showPassword
                      }
                      aria-pressed={showConfirmPassword}
                      disabled={isSubmitting}
                    >
                      {showConfirmPassword ? t.hide : t.show}
                    </button>
                  </div>
                </div>
              )}

              {/* SUBMIT BUTTON */}
              <button
                type="submit"
                className="auth-submit"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
              >
                {isSubmitting
                  ? messages.loading
                  : isRegister
                    ? t.registerButton
                    : t.loginButton}

                <span aria-hidden="true">
                  {isSubmitting ? "…" : "→"}
                </span>
              </button>

              {/* SERVER FEEDBACK */}
              {feedback && (
                <div
                  className={`auth-notice auth-notice--${feedback.type}`}
                  role={
                    feedback.type === "error"
                      ? "alert"
                      : "status"
                  }
                  aria-live="polite"
                >
                  {feedback.message}
                </div>
              )}
            </form>

            {/* SWITCH LOGIN / REGISTER */}
            <div className="auth-switch">
              {isRegister
                ? t.hasAccount
                : t.noAccount}

              {" "}

              <Link
                href={isRegister ? "/login" : "/register"}
              >
                {isRegister
                  ? t.loginLink
                  : t.registerLink}
              </Link>
            </div>

            {/* FOOTER */}
            <div className="auth-card-footer">
              {t.footer}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}