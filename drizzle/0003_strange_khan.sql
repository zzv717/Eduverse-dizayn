CREATE TYPE "public"."ai_approval_status" AS ENUM('pending', 'approved', 'rejected', 'expired');--> statement-breakpoint
CREATE TYPE "public"."ai_log_level" AS ENUM('info', 'warning', 'error');--> statement-breakpoint
CREATE TYPE "public"."ai_permission_action" AS ENUM('read', 'write', 'create', 'delete', 'execute');--> statement-breakpoint
CREATE TYPE "public"."ai_permission_type" AS ENUM('one-time', 'persistent');--> statement-breakpoint
CREATE TYPE "public"."ai_task_status" AS ENUM('pending', 'in_progress', 'waiting_approval', 'completed', 'failed', 'cancelled');--> statement-breakpoint
CREATE TABLE "ai_agent_approvals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"agent" varchar(64) NOT NULL,
	"action" "ai_permission_action" NOT NULL,
	"target" varchar(1000) NOT NULL,
	"reason" varchar(2000) NOT NULL,
	"status" "ai_approval_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" uuid
);
--> statement-breakpoint
CREATE TABLE "ai_agent_execution_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"agent" varchar(64) NOT NULL,
	"level" "ai_log_level" DEFAULT 'info' NOT NULL,
	"event" varchar(120) NOT NULL,
	"message" varchar(2000) NOT NULL,
	"details" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_agent_permissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"target" varchar(1000) NOT NULL,
	"action" "ai_permission_action" NOT NULL,
	"type" "ai_permission_type" NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	"consumed_at" timestamp with time zone,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ai_agent_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text NOT NULL,
	"agent" varchar(64) NOT NULL,
	"status" "ai_task_status" DEFAULT 'pending' NOT NULL,
	"plan" jsonb,
	"result" jsonb,
	"last_error" text,
	"execution_attempt" integer DEFAULT 0 NOT NULL,
	"idempotency_key" varchar(128),
	"execution_started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_agent_approvals" ADD CONSTRAINT "ai_agent_approvals_task_id_ai_agent_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."ai_agent_tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_agent_approvals" ADD CONSTRAINT "ai_agent_approvals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_agent_approvals" ADD CONSTRAINT "ai_agent_approvals_resolved_by_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_agent_execution_logs" ADD CONSTRAINT "ai_agent_execution_logs_task_id_ai_agent_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."ai_agent_tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_agent_execution_logs" ADD CONSTRAINT "ai_agent_execution_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_agent_permissions" ADD CONSTRAINT "ai_agent_permissions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_agent_tasks" ADD CONSTRAINT "ai_agent_tasks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_agent_approvals_task_id_idx" ON "ai_agent_approvals" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "ai_agent_approvals_user_id_idx" ON "ai_agent_approvals" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ai_agent_approvals_status_idx" ON "ai_agent_approvals" USING btree ("status");--> statement-breakpoint
CREATE INDEX "ai_agent_approvals_expires_at_idx" ON "ai_agent_approvals" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "ai_agent_approvals_user_status_idx" ON "ai_agent_approvals" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "ai_agent_logs_task_id_idx" ON "ai_agent_execution_logs" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "ai_agent_logs_user_id_idx" ON "ai_agent_execution_logs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ai_agent_logs_created_at_idx" ON "ai_agent_execution_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "ai_agent_logs_task_created_idx" ON "ai_agent_execution_logs" USING btree ("task_id","created_at");--> statement-breakpoint
CREATE INDEX "ai_agent_permissions_user_id_idx" ON "ai_agent_permissions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ai_agent_permissions_target_idx" ON "ai_agent_permissions" USING btree ("target");--> statement-breakpoint
CREATE INDEX "ai_agent_permissions_action_idx" ON "ai_agent_permissions" USING btree ("action");--> statement-breakpoint
CREATE INDEX "ai_agent_permissions_user_target_idx" ON "ai_agent_permissions" USING btree ("user_id","target");--> statement-breakpoint
CREATE INDEX "ai_agent_tasks_user_id_idx" ON "ai_agent_tasks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ai_agent_tasks_status_idx" ON "ai_agent_tasks" USING btree ("status");--> statement-breakpoint
CREATE INDEX "ai_agent_tasks_created_at_idx" ON "ai_agent_tasks" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "ai_agent_tasks_user_status_idx" ON "ai_agent_tasks" USING btree ("user_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "ai_agent_tasks_idempotency_unique" ON "ai_agent_tasks" USING btree ("user_id","idempotency_key");