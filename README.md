# EDUVERSE

EDUVERSE is a Next.js App Router learning platform with PostgreSQL/Drizzle data access, database-backed session authentication, student development/LMS routes, teacher course management, AI Mentor, and a guarded multi-agent workflow. The supplied Repomix snapshot was reconstructed into this workspace; it is **not a linked GitHub checkout**, so edits here do not automatically change the user's original repository.

## Requirements

- Node.js 22.12+ recommended by this dependency set (the validation container used Node 20.20.2 and emitted an engine warning).
- PostgreSQL service.
- Optional OpenAI-compatible AI gateway for Mentor / AI Agents.

## Local setup

```bash
npm ci
cp .env.example .env.local
```

Edit `.env.local` with your own PostgreSQL URL and a strong private `AUTH_SECRET` (at least 32 random bytes; e.g. create a new value using `openssl rand -base64 48`). Optional AI gateway credentials are required only for AI features. Never commit `.env.local` or place the AI key in browser code.

Review the migration files, then apply them to a **disposable or staging database**:

```bash
node run-migrations.mjs
npm run dev
```

Open http://localhost:3000. Run `npm run lint`, `npm run test:agent-safety`, and `npm run build` for local checks. The isolated agent safety tests need no database. Do not run the legacy database integration test `src/modules/ai-agents/core/agent-system.test.js`: it uses a hard-coded test-user ID and references stale approval APIs.

## Implemented application areas

- Uzbek/Russian/English landing and login/registration copy, with browser-local language preference.
- Account registration/login/logout using bcrypt, signed HttpOnly session cookie, and a database-backed revocable session.
- Authenticated student dashboard and development center, study plans, course enrollment/progress, lesson and quiz/assignment schema/routes.
- Teacher-owned course/lesson routes and teacher workspace pages.
- AI Mentor that returns a clear provider-configuration error rather than invented answers.
- AI-agent task plans, persisted execution/approval records, guarded per-file writes, file path restrictions, status timeline API, and a task/approval inspector page. These routes fail closed unless the authenticated operator UUID is explicitly set in `EDUVERSE_AI_AGENT_USER_IDS`.
- Signature Midnight Blue × Neon Green visual system and responsive layout.

## Known limitations (not a production-complete product)

- There are `student`, `teacher`, and `institution` enum roles only. School-admin/platform-admin roles, school tenancy/isolation, attendance, grading, complete assignment workflows, and admin dashboards are not in the snapshot.
- There is no subscription schema/API, server-side plan enforcement, billing history, or payment provider. The landing page shows the requested Free $0 / Pro $19 / Premium $49 monthly pricing but explicitly states that choosing a plan does not charge; the tier feature bullets are product-copy, not enforced entitlements.
- The AI agent API persists tasks but execution runs in a synchronous request; the filesystem target is the current app directory. Production execution should move into an isolated, persistent worker/sandbox before enabling file-writing agents for general users.
- Production-grade shared rate limiting, email verification, password recovery, full multilingual coverage across authenticated pages, comprehensive attendance/communications/analytics, and end-to-end tests remain outstanding.
- No `.env.local` or third-party secrets were supplied. Database migrations, live auth/LMS, AI provider, and payment behavior were not exercised against real services.

## Safety notes

- `set-teacher.mjs` is a privileged manual role-change helper and now requires an explicit opt-in, a verified target UUID, and a confirmation token. Do not run it against production without independent authorization and review.
- AI writes must consume an unexpired, user/task/agent/action/path-matched, one-time approval. The agent's file access remains a sensitive capability and should be sandboxed before production deployment.
"# Eduverse-dizayn" 
