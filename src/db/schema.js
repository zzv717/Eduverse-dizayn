import {
  pgTable,
  pgEnum,
  uuid,
  varchar,
  boolean,
  text,
  integer,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ============================================
// USER ROLE
// ============================================

export const userRoleEnum = pgEnum("user_role", [
  "student",
  "teacher",
  "institution",
]);

// ============================================
// USERS
// ============================================

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    fullName: varchar("full_name", { length: 160 }).notNull(),

    email: varchar("email", { length: 254 }).notNull(),

    passwordHash: varchar("password_hash", {
      length: 255,
    }).notNull(),

    role: userRoleEnum("role")
      .notNull()
      .default("student"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    }).notNull().defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    }).notNull().defaultNow(),
  },
  (table) => ({
    emailUnique: uniqueIndex("users_email_unique")
      .on(table.email),
  })
);

// ============================================
// SESSIONS
// ============================================

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
      }),

    tokenId: varchar("token_id", {
      length: 64,
    }).notNull(),

    expiresAt: timestamp("expires_at", {
      withTimezone: true,
    }).notNull(),

    revokedAt: timestamp("revoked_at", {
      withTimezone: true,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    }).notNull().defaultNow(),
  },
  (table) => ({
    tokenUnique: uniqueIndex("sessions_token_id_unique")
      .on(table.tokenId),

    userIndex: index("sessions_user_id_idx")
      .on(table.userId),
  })
);


// ============================================
// COURSES
// ============================================

export const courseLevelEnum = pgEnum("course_level", [
  "beginner",
  "intermediate",
  "advanced",
]);

export const courses = pgTable(
  "courses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 180 }).notNull(),
    description: text("description").notNull(),
    category: varchar("category", { length: 100 }).notNull(),
    level: courseLevelEnum("level").notNull().default("beginner"),
    teacherId: uuid("teacher_id").references(() => users.id, {
      onDelete: "set null",
    }),
    isPublished: boolean("is_published").notNull().default(false),
    createdAt: timestamp("created_at", {
      withTimezone: true,
    }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    }).notNull().defaultNow(),
  },
  (table) => ({
    teacherIndex: index("courses_teacher_id_idx").on(table.teacherId),
    publishedIndex: index("courses_published_idx").on(table.isPublished),
  })
);

// ============================================
// LESSONS
// ============================================

export const lessons = pgTable(
  "lessons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 180 }).notNull(),
    content: text("content").notNull(),
    position: integer("position").notNull().default(1),
    createdAt: timestamp("created_at", {
      withTimezone: true,
    }).notNull().defaultNow(),
  },
  (table) => ({
    courseIndex: index("lessons_course_id_idx").on(table.courseId),
    coursePositionUnique: uniqueIndex("lessons_course_position_unique")
      .on(table.courseId, table.position),
  })
);

// ============================================
// ENROLLMENTS
// ============================================

export const enrollments = pgTable(
  "enrollments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    enrolledAt: timestamp("enrolled_at", {
      withTimezone: true,
    }).notNull().defaultNow(),
  },
  (table) => ({
    userCourseUnique: uniqueIndex("enrollments_user_course_unique")
      .on(table.userId, table.courseId),
    userIndex: index("enrollments_user_id_idx").on(table.userId),
    courseIndex: index("enrollments_course_id_idx").on(table.courseId),
  })
);

// ============================================
// LESSON PROGRESS
// ============================================

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    completedAt: timestamp("completed_at", {
      withTimezone: true,
    }).notNull().defaultNow(),
  },
  (table) => ({
    userLessonUnique: uniqueIndex("lesson_progress_user_lesson_unique")
      .on(table.userId, table.lessonId),
    userIndex: index("lesson_progress_user_id_idx").on(table.userId),
  })
);


// ============================================
// EDUVERSE AI AGENTS DATABASE
// ============================================

// Muhim: ushbu blokdan oldin `users` jadvali
// e'lon qilingan bo'lishi kerak.

// ============================================
// ENUMS
// ============================================

export const aiTaskStatusEnum = pgEnum("ai_task_status", [
  "pending",
  "in_progress",
  "waiting_approval",
  "completed",
  "failed",
  "cancelled",
]);

export const aiApprovalStatusEnum = pgEnum("ai_approval_status", [
  "pending",
  "approved",
  "rejected",
  "expired",
]);

export const aiPermissionActionEnum = pgEnum("ai_permission_action", [
  "read",
  "write",
  "create",
  "delete",
  "execute",
]);

export const aiPermissionTypeEnum = pgEnum("ai_permission_type", [
  "one-time",
  "persistent",
]);

export const aiLogLevelEnum = pgEnum("ai_log_level", [
  "info",
  "warning",
  "error",
]);

// ============================================
// AI AGENT TASKS
// ============================================

export const aiAgentTasks = pgTable(
  "ai_agent_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    title: varchar("title", { length: 200 }).notNull(),

    description: text("description").notNull(),

    agent: varchar("agent", { length: 64 }).notNull(),

    status: aiTaskStatusEnum("status")
      .notNull()
      .default("pending"),

    plan: jsonb("plan"),

    result: jsonb("result"),

    lastError: text("last_error"),

    executionAttempt: integer("execution_attempt")
      .notNull()
      .default(0),

    idempotencyKey: varchar("idempotency_key", {
      length: 128,
    }),

    executionStartedAt: timestamp("execution_started_at", {
      withTimezone: true,
    }),

    completedAt: timestamp("completed_at", {
      withTimezone: true,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userIndex: index("ai_agent_tasks_user_id_idx")
      .on(table.userId),

    statusIndex: index("ai_agent_tasks_status_idx")
      .on(table.status),

    createdIndex: index("ai_agent_tasks_created_at_idx")
      .on(table.createdAt),

    userStatusIndex: index("ai_agent_tasks_user_status_idx")
      .on(table.userId, table.status),

    idempotencyUnique: uniqueIndex(
      "ai_agent_tasks_idempotency_unique"
    ).on(table.userId, table.idempotencyKey),
  })
);

// ============================================
// AI AGENT APPROVALS
// ============================================

export const aiAgentApprovals = pgTable(
  "ai_agent_approvals",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    taskId: uuid("task_id")
      .notNull()
      .references(() => aiAgentTasks.id, {
        onDelete: "cascade",
      }),

    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
      }),

    agent: varchar("agent", { length: 64 }).notNull(),

    action: aiPermissionActionEnum("action").notNull(),

    target: varchar("target", { length: 1000 }).notNull(),

    reason: varchar("reason", { length: 2000 }).notNull(),

    status: aiApprovalStatusEnum("status")
      .notNull()
      .default("pending"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    expiresAt: timestamp("expires_at", {
      withTimezone: true,
    }).notNull(),

    resolvedAt: timestamp("resolved_at", {
      withTimezone: true,
    }),

    usedAt: timestamp("used_at", {
      withTimezone: true,
    }),

    resolvedBy: uuid("resolved_by").references(() => users.id, {
      onDelete: "set null",
    }),
  },
  (table) => ({
    taskIndex: index("ai_agent_approvals_task_id_idx")
      .on(table.taskId),

    userIndex: index("ai_agent_approvals_user_id_idx")
      .on(table.userId),

    statusIndex: index("ai_agent_approvals_status_idx")
      .on(table.status),

    expirationIndex: index("ai_agent_approvals_expires_at_idx")
      .on(table.expiresAt),

    userStatusIndex: index("ai_agent_approvals_user_status_idx")
      .on(table.userId, table.status),
  })
);

// ============================================
// AI AGENT EXECUTION LOGS
// ============================================

export const aiAgentExecutionLogs = pgTable(
  "ai_agent_execution_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    taskId: uuid("task_id")
      .notNull()
      .references(() => aiAgentTasks.id, {
        onDelete: "cascade",
      }),

    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
      }),

    agent: varchar("agent", { length: 64 }).notNull(),

    level: aiLogLevelEnum("level")
      .notNull()
      .default("info"),

    event: varchar("event", { length: 120 }).notNull(),

    message: varchar("message", { length: 2000 }).notNull(),

    details: jsonb("details"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    taskIndex: index("ai_agent_logs_task_id_idx")
      .on(table.taskId),

    userIndex: index("ai_agent_logs_user_id_idx")
      .on(table.userId),

    createdIndex: index("ai_agent_logs_created_at_idx")
      .on(table.createdAt),

    taskCreatedIndex: index("ai_agent_logs_task_created_idx")
      .on(table.taskId, table.createdAt),
  })
);

// ============================================
// AI AGENT PERMISSIONS
// ============================================

export const aiAgentPermissions = pgTable(
  "ai_agent_permissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
      }),

    target: varchar("target", { length: 1000 }).notNull(),

    action: aiPermissionActionEnum("action").notNull(),

    type: aiPermissionTypeEnum("type").notNull(),

    grantedAt: timestamp("granted_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    expiresAt: timestamp("expires_at", {
      withTimezone: true,
    }),

    consumedAt: timestamp("consumed_at", {
      withTimezone: true,
    }),

    revokedAt: timestamp("revoked_at", {
      withTimezone: true,
    }),
  },
  (table) => ({
    userIndex: index("ai_agent_permissions_user_id_idx")
      .on(table.userId),

    targetIndex: index("ai_agent_permissions_target_idx")
      .on(table.target),

    actionIndex: index("ai_agent_permissions_action_idx")
      .on(table.action),

    userTargetIndex: index("ai_agent_permissions_user_target_idx")
      .on(table.userId, table.target),
  })
);

// ============================================
// ASSIGNMENTS
// ============================================

export const assignments = pgTable(
  "assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 180 }).notNull(),
    description: text("description").notNull(),
    maxScore: integer("max_score").notNull().default(100),
    dueDate: timestamp("due_date", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    courseIndex: index("assignments_course_id_idx").on(table.courseId),
  })
);

// ============================================
// ASSIGNMENT SUBMISSIONS
// ============================================

export const assignmentSubmissions = pgTable(
  "assignment_submissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    score: integer("score"),
    status: varchar("status", { length: 30 })
      .notNull()
      .default("submitted"),
    feedback: text("feedback"),
    submittedAt: timestamp("submitted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userAssignmentUnique: uniqueIndex(
      "submissions_user_assignment_unique"
    ).on(table.userId, table.assignmentId),
    userIndex: index("submissions_user_id_idx").on(table.userId),
  })
);

// ============================================
// QUIZZES
// ============================================

export const quizzes = pgTable(
  "quizzes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 180 }).notNull(),
    topic: varchar("topic", { length: 120 }).notNull(),
    totalQuestions: integer("total_questions").notNull().default(10),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    courseIndex: index("quizzes_course_id_idx").on(table.courseId),
  })
);

// ============================================
// QUIZ ATTEMPTS
// ============================================

export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    quizId: uuid("quiz_id")
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    correctCount: integer("correct_count").notNull(),
    totalCount: integer("total_count").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    quizIndex: index("quiz_attempts_quiz_id_idx").on(table.quizId),
    userIndex: index("quiz_attempts_user_id_idx").on(table.userId),
  })
);

// ============================================
// USER ACHIEVEMENTS
// ============================================

export const userAchievements = pgTable(
  "user_achievements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 80 }).notNull(),
    title: varchar("title", { length: 120 }).notNull(),
    description: text("description").notNull(),
    xpReward: integer("xp_reward").notNull().default(50),
    earnedAt: timestamp("earned_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userCodeUnique: uniqueIndex(
      "user_achievements_user_code_unique"
    ).on(table.userId, table.code),
    userIndex: index("user_achievements_user_id_idx").on(table.userId),
  })
);

// ============================================
// STUDY PLANS
// ============================================

export const studyPlans = pgTable(
  "study_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").references(() => courses.id, {
      onDelete: "set null",
    }),
    title: varchar("title", { length: 200 }).notNull(),
    priority: varchar("priority", { length: 20 })
      .notNull()
      .default("medium"),
    targetDate: timestamp("target_date", { withTimezone: true }),
    isCompleted: boolean("is_completed").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userIndex: index("study_plans_user_id_idx").on(table.userId),
  })
);
