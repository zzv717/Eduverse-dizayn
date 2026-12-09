"use client";

import { useEffect, useState } from "react";
import { getSavedLanguage, saveLanguage } from "@/lib/language.js";

const translations = {
  uz: {
    home: "Bosh sahifa",
    features: "Imkoniyatlar",
    pricing: "Tariflar",
    login: "Kirish",
    register: "Boshlash",
    badge: "Ta'limning yangi avlodi",
    title: "Kelajak ta'limi",
    highlight: "bir platformada.",
    description:
      "O'quvchilar, o'qituvchilar va ta'lim muassasalari uchun yagona raqamli ekotizim. Bilim, boshqaruv va rivojlanish — barchasi bir joyda.",
    start: "Bepul boshlash",
    explore: "Platformani o'rganish",
    students: "O'quvchilar",
    teachers: "O'qituvchilar",
    courses: "Kurslar",
    dashboard: "Boshqaruv paneli",
    demo: "JONLI DEMO",
    activity: "Ta'lim faolligi",
    weekly: "Haftalik",
    monthly: "Oylik",
    online: "Tizim faol ishlamoqda",
    growth: "O'sish ko'rsatkichi",
    smartLearning: "Aqlli ta'lim",
    allInOne: "Barchasi bir platformada",
    trust: "Yagona raqamli ta'lim ekotizimi",
    featuresTitle: "Ta'lim uchun barcha imkoniyatlar",
    featuresText:
      "Ta'lim jarayonini boshqarish, o'rganish va natijalarni kuzatish uchun kerakli vositalar yagona platformada.",
    featureNames: [
      "Aqlli boshqaruv",
      "Raqamli sinfxona",
      "Natijalar tahlili",
      "Xavfsiz tizim",
    ],
    featureTexts: [
      "Ta'lim jarayonlari va kundalik vazifalarni yagona markazdan boshqaring.",
      "Darslar, materiallar va topshiriqlarni qulay onlayn muhitda tashkil qiling.",
      "O'zlashtirish, faollik va rivojlanish dinamikasini tushunarli ko'ring.",
      "Hisoblar va ma'lumotlarni himoya qilishni tizimning muhim qismi sifatida ko'ramiz.",
    ],
    learnMore: "Batafsil",
    pricingTitle: "O'zingizga mos tarifni tanlang",
    pricingText:
      "Platformadan bepul foydalanishni boshlang va ehtiyojlaringizga qarab imkoniyatlarni kengaytiring.",
    plans: ["FREE", "PRO", "PREMIUM"],
    suffixes: ["/ oy", "/ oy", "/ oy"],
    planDescriptions: [
      "Asosiy imkoniyatlarni sinab ko‘ring",
      "Faol o‘rganuvchilar uchun",
      "To‘liq ta’lim imkoniyatlari",
    ],
    planFeatures: [
      ["Platformaning 50% imkoniyatlari", "Asosiy kurslar va darslar", "O‘quv jarayoni kuzatuvi"],
      ["Platformaning 75% imkoniyatlari", "Barcha asosiy kurslar", "Kengaytirilgan tahlillar"],
      ["Platformaning 100% imkoniyatlari", "AI Mentor imkoniyati", "Ustuvor yordam"],
    ],
    choose: "Tarifni tanlash",
    popular: "OMMABOP",
    pricingNote:
      "Ko‘rsatilgan tariflar Free $0, Pro $19 va Premium $49/oy. To‘lov provayderi ulanmagan; tarifni tanlash hozircha to‘lovni amalga oshirmaydi.",
    footer: "Ta'lim kelajagini bugun yarating.",
    footerCaption: "Bilim sari yangi raqamli olam.",
  },
  ru: {
    home: "Главная",
    features: "Возможности",
    pricing: "Тарифы",
    login: "Войти",
    register: "Начать",
    badge: "Новое поколение образования",
    title: "Образование будущего",
    highlight: "на одной платформе.",
    description:
      "Единая цифровая экосистема для учеников, учителей и образовательных учреждений. Знания, управление и развитие — в одном месте.",
    start: "Начать бесплатно",
    explore: "Изучить платформу",
    students: "Ученики",
    teachers: "Учителя",
    courses: "Курсы",
    dashboard: "Панель управления",
    demo: "ДЕМО В РЕАЛЬНОМ ВРЕМЕНИ",
    activity: "Учебная активность",
    weekly: "За неделю",
    monthly: "За месяц",
    online: "Система работает",
    growth: "Рост обучения",
    smartLearning: "Умное обучение",
    allInOne: "Всё на одной платформе",
    trust: "Единая цифровая образовательная экосистема",
    featuresTitle: "Всё необходимое для образования",
    featuresText:
      "Инструменты для управления обучением, работы и отслеживания результатов на одной платформе.",
    featureNames: [
      "Умное управление",
      "Цифровой класс",
      "Аналитика результатов",
      "Безопасная система",
    ],
    featureTexts: [
      "Управляйте учебными процессами и ежедневными задачами из единого центра.",
      "Организуйте уроки, материалы и задания в удобной онлайн-среде.",
      "Наглядно отслеживайте успеваемость, активность и динамику развития.",
      "Защита аккаунтов и данных — важная часть платформы.",
    ],
    learnMore: "Подробнее",
    pricingTitle: "Выберите подходящий тариф",
    pricingText:
      "Начните бесплатно и расширяйте возможности в соответствии со своими потребностями.",
    plans: ["FREE", "PRO", "PREMIUM"],
    suffixes: ["/ мес.", "/ мес.", "/ мес."],
    planDescriptions: [
      "Для знакомства с платформой",
      "Для активных учащихся",
      "Полный набор возможностей",
    ],
    planFeatures: [
      ["50% возможностей платформы", "Базовые курсы и уроки", "Отслеживание обучения"],
      ["75% возможностей платформы", "Основные курсы", "Расширенная аналитика"],
      ["100% возможностей платформы", "ИИ-наставник", "Приоритетная поддержка"],
    ],
    choose: "Выбрать тариф",
    popular: "ПОПУЛЯРНЫЙ",
    pricingNote:
      "Планы: Free $0, Pro $19 и Premium $49 в месяц. Платёжный провайдер не подключён; выбор тарифа пока не списывает оплату.",
    footer: "Создавайте будущее образования сегодня.",
    footerCaption: "Новый цифровой мир знаний.",
  },
  en: {
    home: "Home",
    features: "Features",
    pricing: "Pricing",
    login: "Log in",
    register: "Get started",
    badge: "The next generation of education",
    title: "Education of the future",
    highlight: "in one platform.",
    description:
      "One digital ecosystem for students, teachers and educational institutions. Learning, management and growth — connected in one place.",
    start: "Start for free",
    explore: "Explore platform",
    students: "Students",
    teachers: "Teachers",
    courses: "Courses",
    dashboard: "Workspace overview",
    demo: "LIVE DEMO",
    activity: "Learning activity",
    weekly: "Weekly",
    monthly: "Monthly",
    online: "System operational",
    growth: "Learning growth",
    smartLearning: "Smart learning",
    allInOne: "Everything in one place",
    trust: "One connected digital education ecosystem",
    featuresTitle: "Everything education needs",
    featuresText:
      "Essential tools to manage learning, collaborate and understand progress in one platform.",
    featureNames: [
      "Smart management",
      "Digital classroom",
      "Performance analytics",
      "Secure system",
    ],
    featureTexts: [
      "Manage learning processes and everyday tasks from one central workspace.",
      "Organize lessons, resources and assignments in a convenient online space.",
      "Understand performance, engagement and progress at a glance.",
      "Account and data protection are built into the platform approach.",
    ],
    learnMore: "Explore",
    pricingTitle: "Choose your plan",
    pricingText:
      "Start for free and expand your toolkit as your learning needs grow.",
    plans: ["FREE", "PRO", "PREMIUM"],
    suffixes: ["/ mo", "/ mo", "/ mo"],
    planDescriptions: [
      "Explore the platform",
      "For active learners",
      "The complete learning toolkit",
    ],
    planFeatures: [
      ["50% of platform features", "Core courses and lessons", "Learning progress tracking"],
      ["75% of platform features", "Core course catalog", "Advanced analytics"],
      ["100% of platform features", "AI Mentor access", "Priority support"],
    ],
    choose: "Choose plan",
    popular: "MOST POPULAR",
    pricingNote:
      "Plans: Free $0, Pro $19 and Premium $49 per month. Payments are not connected; selecting a plan does not charge you.",
    footer: "Build the future of education today.",
    footerCaption: "A new digital world of knowledge.",
  },
};

const featureCards = [
  { icon: "◈", color: "blue" },
  { icon: "▤", color: "purple" },
  { icon: "⌁", color: "cyan" },
  { icon: "⬡", color: "green" },
];

const plans = [
  { price: "0", color: "" },
  { price: "19", color: "popular" },
  { price: "49", color: "" },
];

const weeklyActivity = [38, 65, 48, 82, 56, 94, 72];
const monthlyActivity = [52, 68, 59, 78, 70, 96, 84];
const chartDays = {
  weekly: ["M", "T", "W", "T", "F", "S", "S"],
  monthly: ["1", "5", "10", "15", "20", "25", "30"],
};

function handleCardMove(event) {
  if (event.pointerType === "touch") return;

  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const centerX = rect.width / 2;
  const centerY = rect.height / 2;

  if (!centerX || !centerY) return;

  const rotateX = ((centerY - y) / centerY) * 6;
  const rotateY = ((x - centerX) / centerX) * 6;

  card.style.setProperty("--rotate-x", `${rotateX.toFixed(2)}deg`);
  card.style.setProperty("--rotate-y", `${rotateY.toFixed(2)}deg`);
  card.style.setProperty("--mouse-x", `${x}px`);
  card.style.setProperty("--mouse-y", `${y}px`);
}

function handleCardLeave(event) {
  const card = event.currentTarget;
  card.style.setProperty("--rotate-x", "0deg");
  card.style.setProperty("--rotate-y", "0deg");
}

function Brand() {
  return (
    <a href="#home" className="brand" aria-label="Eduverse home">
      <span className="brand-icon">E</span>
      <span>
        Edu<span className="brand-accent">verse</span>
      </span>
    </a>
  );
}

export default function LandingPage() {
  const [language, setLanguage] = useState("uz");
  useEffect(() => {
    const saved = getSavedLanguage();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLanguage(saved);
    saveLanguage(saved);
  }, []);
  const [chartPeriod, setChartPeriod] = useState("weekly");
  const t = translations[language] || translations.uz;
  const activity = chartPeriod === "weekly" ? weeklyActivity : monthlyActivity;

  function changeLanguage(value) {
    setLanguage(value);
    saveLanguage(value);
  }

  return (
    <main className="landing" id="home">
      {/* NAVIGATION */}
      <header className="navbar">
        <Brand />

        <nav className="nav-links" aria-label="Main navigation">
          <a href="#home">{t.home}</a>
          <a href="#features">{t.features}</a>
          <a href="#pricing">{t.pricing}</a>
        </nav>

        <div className="nav-actions">
          <select
            id="site-language"
            className="language-select"
            value={language}
            onChange={(event) => changeLanguage(event.target.value)}
            aria-label="Select language"
          >
            <option value="uz">UZ</option>
            <option value="ru">RU</option>
            <option value="en">EN</option>
          </select>

          <a href="/login" className="login-link">
            {t.login}
          </a>
          <a href="/register" className="button button-small">
            {t.register} <span aria-hidden="true">↗</span>
          </a>
        </div>
      </header>

      {/* HERO */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-glow glow-one" aria-hidden="true" />
        <div className="hero-glow glow-two" aria-hidden="true" />

        <div className="hero-content">
          <div className="hero-badge">
            <span className="status-dot" />
            {t.badge}
          </div>

          <h1 id="hero-title">
            {t.title}
            <br />
            <span>{t.highlight}</span>
          </h1>

          <p className="hero-description">{t.description}</p>

          <div className="hero-actions">
            <a href="/register" className="button">
              {t.start} <span aria-hidden="true">⟶</span>
            </a>
            <a href="#features" className="button button-outline">
              {t.explore}
            </a>
          </div>

          <div className="hero-trust">
            <span aria-hidden="true">✦</span> {t.trust}
          </div>
        </div>

        {/* HOLOGRAPHIC DASHBOARD PREVIEW */}
        <div className="hero-visual">
          <div className="dashboard-preview">
            <div className="preview-top">
              <div className="preview-brand">
                E <span>Eduverse</span>
              </div>
              <div className="preview-avatar" aria-label="Demo profile">
                S
              </div>
            </div>

            <div className="preview-heading">
              <span>{t.dashboard}</span>
              <span className="preview-label">{t.demo}</span>
            </div>

            <div className="preview-grid">
              <div
                className="preview-card"
                onPointerMove={handleCardMove}
                onPointerLeave={handleCardLeave}
              >
                <span aria-hidden="true">◈</span>
                <strong>12,450</strong>
                <small>{t.students}</small>
              </div>
              <div
                className="preview-card"
                onPointerMove={handleCardMove}
                onPointerLeave={handleCardLeave}
              >
                <span aria-hidden="true">♙</span>
                <strong>840</strong>
                <small>{t.teachers}</small>
              </div>
              <div
                className="preview-card"
                onPointerMove={handleCardMove}
                onPointerLeave={handleCardLeave}
              >
                <span aria-hidden="true">▤</span>
                <strong>320</strong>
                <small>{t.courses}</small>
              </div>
            </div>

            <div className="preview-chart">
              <div className="chart-heading">
                <strong>{t.activity}</strong>
                <select
                  className="language-select"
                  style={{ padding: "5px 8px", fontSize: "10px", borderRadius: "7px" }}
                  value={chartPeriod}
                  onChange={(event) => setChartPeriod(event.target.value)}
                  aria-label="Chart period"
                >
                  <option value="weekly">{t.weekly}</option>
                  <option value="monthly">{t.monthly}</option>
                </select>
              </div>

              <div className="chart-bars" aria-label={`${t.activity}: ${t[chartPeriod]}`}>
                {activity.map((height, index) => (
                  <div className="chart-column" key={`${chartPeriod}-${index}`}>
                    <div style={{ height: `${height}%` }} />
                  </div>
                ))}
              </div>

              <div className="chart-days" aria-hidden="true">
                {chartDays[chartPeriod].map((day, index) => (
                  <span key={`${day}-${index}`}>{day}</span>
                ))}
              </div>
            </div>

            <div className="preview-bottom">
              <span className="status-dot" />
              {t.online}
              <span aria-hidden="true">•••</span>
            </div>
          </div>

          <div className="floating-card floating-one">
            <span aria-hidden="true">✦</span>
            <div>
              <strong>+24.8%</strong>
              <small>{t.growth}</small>
            </div>
          </div>

          <div className="floating-card floating-two">
            <span aria-hidden="true">✓</span>
            <div>
              <strong>{t.smartLearning}</strong>
              <small>{t.allInOne}</small>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="features-section" id="features">
        <div className="section-heading">
          <span className="eyebrow">WHY EDUVERSE</span>
          <h2>{t.featuresTitle}</h2>
          <p>{t.featuresText}</p>
        </div>

        <div className="feature-grid">
          {featureCards.map((feature, index) => (
            <article
              className="feature-card"
              key={`${feature.color}-${index}`}
              onPointerMove={handleCardMove}
              onPointerLeave={handleCardLeave}
            >
              <div className={`feature-icon ${feature.color}`} aria-hidden="true">
                {feature.icon}
              </div>
              <h3>{t.featureNames[index]}</h3>
              <p>{t.featureTexts[index]}</p>
              <a href="#pricing">
                {t.learnMore} <span aria-hidden="true">⟶</span>
              </a>
            </article>
          ))}
        </div>
      </section>

      {/* PRICING */}
      <section className="pricing-section" id="pricing">
        <div className="section-heading">
          <span className="eyebrow">SIMPLE &amp; FLEXIBLE</span>
          <h2>{t.pricingTitle}</h2>
          <p>{t.pricingText}</p>
        </div>

        <div className="pricing-grid">
          {plans.map((plan, index) => (
            <article
              className={`pricing-card ${plan.color}`}
              key={plan.price}
              onPointerMove={handleCardMove}
              onPointerLeave={handleCardLeave}
            >
              {index === 1 && (
                <span className="popular-label">{t.popular}</span>
              )}
              <h3>{t.plans[index]}</h3>
              <p>{t.planDescriptions[index]}</p>
              <div className="price">
                <strong>${plan.price}</strong>
                <span>{t.suffixes[index]}</span>
              </div>
              <ul className="plan-feature-list">
                {t.planFeatures[index].map((feature) => (
                  <li key={feature}><span aria-hidden="true">✓</span>{feature}</li>
                ))}
              </ul>
              <a
                href="/register"
                className={index === 1 ? "button" : "button button-outline"}
              >
                {t.choose} <span aria-hidden="true">⟶</span>
              </a>
            </article>
          ))}
        </div>

        <p className="pricing-note">* {t.pricingNote}</p>
      </section>

      {/* FOOTER */}
      <footer className="footer">
        <Brand />
        <p>
          {t.footer}
          <br />
          <span>{t.footerCaption}</span>
        </p>
        <span>© {new Date().getFullYear()} Eduverse</span>
      </footer>
    </main>
  );
}