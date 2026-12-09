import { createPlan } from "../agents/planner.js";
import { researchTask } from "../agents/researcher.js";
import { developTask } from "../agents/developer.js";
import { testTask } from "../agents/tester.js";
import { reviewSecurity } from "../agents/security.js";
import { reviewTask } from "../agents/reviewer.js";

const agents = new Map([
  [
    "planner",
    {
      id: "planner",
      name: "Planner",
      role: "Task planning",
      execute: createPlan,
    },
  ],
  [
    "researcher",
    {
      id: "researcher",
      name: "Researcher",
      role: "Technical research",
      execute: researchTask,
    },
  ],
  [
    "developer",
    {
      id: "developer",
      name: "Developer",
      role: "Code proposals",
      execute: developTask,
    },
  ],
  [
    "tester",
    {
      id: "tester",
      name: "Tester",
      role: "Quality testing",
      execute: testTask,
    },
  ],
  [
    "security",
    {
      id: "security",
      name: "Security",
      role: "Security analysis",
      execute: reviewSecurity,
    },
  ],
  [
    "reviewer",
    {
      id: "reviewer",
      name: "Reviewer",
      role: "Final review",
      execute: reviewTask,
    },
  ],
]);

export function getAgent(agentId) {
  return agents.get(agentId) || null;
}

export function listAgents() {
  return Array.from(agents.values()).map(
    ({ execute, ...agent }) => ({
      ...agent,
      status: "registered",
    })
  );
}

export function getAgentCount() {
  return agents.size;
}

export function isAgentAvailable(agentId) {
  return agents.has(agentId);
}