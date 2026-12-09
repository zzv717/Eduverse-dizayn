// Fail closed: filesystem-capable agents are available only to explicitly
// allowlisted operator UUIDs. Never rely on a client-supplied role or ID.
export function canOperateAIAgents(userId, allowlist = process.env.EDUVERSE_AI_AGENT_USER_IDS) {
  if (typeof userId !== "string" || !userId.trim() || typeof allowlist !== "string") {
    return false;
  }

  return allowlist
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .includes(userId);
}
