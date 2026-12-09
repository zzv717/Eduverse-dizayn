import { getAgent } from "./agent-registry.js";

const MAX_TASK_LENGTH = 5000;
const MAX_CONTEXT_LENGTH = 20000;
const MAX_EXECUTION_TIME = 60000;

function validateInput({ agentId, task, context, signal }) {
  if (typeof agentId !== "string" || !agentId.trim()) {
    throw new Error("Agent ID noto'g'ri.");
  }

  if (
    typeof task !== "string" ||
    !task.trim() ||
    task.length > MAX_TASK_LENGTH
  ) {
    throw new Error("Agent topshirig'i noto'g'ri.");
  }

  if (
    typeof context !== "string" ||
    context.length > MAX_CONTEXT_LENGTH
  ) {
    throw new Error("Agent konteksti noto'g'ri.");
  }

  if (
    signal !== undefined &&
    (
      typeof AbortSignal === "undefined" ||
      !(signal instanceof AbortSignal)
    )
  ) {
    throw new Error("Agent signal noto'g'ri.");
  }
}

export async function runAgent({
  agentId,
  task,
  context = "",
  signal,
}) {
  validateInput({ agentId, task, context, signal });

  const agent = getAgent(agentId);

  if (!agent || typeof agent.execute !== "function") {
    throw new Error(`Noma'lum yoki noto'g'ri agent: ${agentId}`);
  }

  if (signal?.aborted) {
    return {
      success: false,
      agentId: agent.id,
      agentName: agent.name,
      durationMs: 0,
      error: "Agent vazifasi bekor qilindi.",
    };
  }

  const startedAt = Date.now();
  const controller = new AbortController();

  let timeoutId;
  let abortFromParent;

  try {
    abortFromParent = () => {
      controller.abort();
    };

    signal?.addEventListener("abort", abortFromParent, {
      once: true,
    });

    const execution = Promise.resolve().then(() => {
      if (controller.signal.aborted) {
        throw new Error("Agent execution aborted");
      }

      return agentId === "planner"
        ? agent.execute(task.trim(), {
            signal: controller.signal,
          })
        : agent.execute(task.trim(), context, {
            signal: controller.signal,
          });
    });

    // Promise rejection hodisasini kuzatib turamiz.
    // Timeoutdan keyin ham execution xatosi nazoratsiz qolmaydi.
    const timeout = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(new Error("Agent execution timeout"));
      }, MAX_EXECUTION_TIME);
    });

    const result = await Promise.race([
      execution,
      timeout,
    ]);

    if (
      !result ||
      typeof result !== "object" ||
      Array.isArray(result)
    ) {
      throw new Error("Agent noto'g'ri natija qaytardi.");
    }

    if (controller.signal.aborted) {
      throw new Error("Agent execution aborted");
    }

    return {
      success: true,
      agentId: agent.id,
      agentName: agent.name,
      durationMs: Date.now() - startedAt,
      result,
    };
  } catch (error) {
    const isTimeout =
      error?.message === "Agent execution timeout";

    const isAborted =
      signal?.aborted ||
      controller.signal.aborted;

    return {
      success: false,
      agentId: agent.id,
      agentName: agent.name,
      durationMs: Date.now() - startedAt,
      error: isTimeout
        ? "AI agent vaqt chegarasidan oshdi."
        : isAborted
          ? "Agent vazifasi bekor qilindi."
          : "AI agent vazifani bajarishda xatoga uchradi.",
    };
  } finally {
    clearTimeout(timeoutId);

    if (abortFromParent) {
      signal?.removeEventListener(
        "abort",
        abortFromParent
      );
    }
  }
}