const RISK_LEVELS = Object.freeze({
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
  CRITICAL: "critical",
});

const ACTION_POLICIES = Object.freeze({
  read: {
    risk: RISK_LEVELS.LOW,
    requiresApproval: false,
  },
  research: {
    risk: RISK_LEVELS.LOW,
    requiresApproval: false,
  },
  analyze: {
    risk: RISK_LEVELS.LOW,
    requiresApproval: false,
  },
  propose_code: {
    risk: RISK_LEVELS.LOW,
    requiresApproval: false,
  },
  configure: {
    risk: RISK_LEVELS.MEDIUM,
    requiresApproval: true,
  },
  write: {
    risk: RISK_LEVELS.HIGH,
    requiresApproval: true,
  },
  create: {
    risk: RISK_LEVELS.HIGH,
    requiresApproval: true,
  },
  delete: {
    risk: RISK_LEVELS.HIGH,
    requiresApproval: true,
  },
  execute: {
    risk: RISK_LEVELS.HIGH,
    requiresApproval: true,
  },
  deploy: {
    risk: RISK_LEVELS.CRITICAL,
    requiresApproval: true,
  },
  database_migration: {
    risk: RISK_LEVELS.CRITICAL,
    requiresApproval: true,
  },
});

export function classifyRisk(action) {
  if (typeof action !== "string" || !action.trim()) {
    throw new Error("Amal turi ko'rsatilishi shart.");
  }

  const policy = ACTION_POLICIES[action.trim()];

  if (!policy) {
    // Noma'lum amallar xavfsizlik uchun yopiq holatda qoladi.
    return {
      action: action.trim(),
      risk: RISK_LEVELS.CRITICAL,
      requiresApproval: true,
      known: false,
    };
  }

  return {
    action: action.trim(),
    ...policy,
    known: true,
  };
}

export function requiresApproval(action, agentRequiresApproval = false) {
  if (typeof agentRequiresApproval !== "boolean") {
    throw new Error("Agent approval qiymati boolean bo'lishi kerak.");
  }

  const policy = classifyRisk(action);

  // Agent talabi xavfsizlik siyosatini faqat kuchaytirishi mumkin.
  return policy.requiresApproval || agentRequiresApproval;
}

export function getRiskLevels() {
  return { ...RISK_LEVELS };
}