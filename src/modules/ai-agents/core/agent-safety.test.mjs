import test from "node:test";
import assert from "node:assert/strict";

import { classifyRisk, requiresApproval } from "./risk-policy.js";
import { checkPermission } from "../permissions/permission-manager.js";
import { canOperateAIAgents } from "./feature-access.js";

test("unknown agent actions fail closed at critical risk", () => {
  const decision = classifyRisk("run_unrecognized_operation");
  assert.equal(decision.known, false);
  assert.equal(decision.risk, "critical");
  assert.equal(decision.requiresApproval, true);
  assert.equal(requiresApproval("run_unrecognized_operation"), true);
});

test("write actions require explicit approval", () => {
  assert.equal(requiresApproval("read"), false);
  assert.equal(requiresApproval("write"), true);
  assert.equal(requiresApproval("create"), true);
  assert.equal(requiresApproval("delete"), true);
  assert.equal(requiresApproval("execute"), true);
});

test("project reads are allowed but writes are denied by default", () => {
  assert.equal(checkPermission("package.json", "read").allowed, true);
  assert.equal(checkPermission("package.json", "write").allowed, false);
});

test("secrets and paths outside the project are denied", () => {
  assert.equal(checkPermission(".env.example", "read").allowed, false);
  assert.equal(checkPermission("../outside.txt", "read").allowed, false);
});

test("unknown permission actions are denied", () => {
  assert.equal(checkPermission("README.md", "shell").allowed, false);
});

test("filesystem-capable agent endpoints fail closed without operator allowlisting", () => {
  const operatorId = "0d882bf6-38ac-4ffc-9994-8580d654d41f";
  assert.equal(canOperateAIAgents(operatorId, ""), false);
  assert.equal(canOperateAIAgents(operatorId, null), false);
  assert.equal(canOperateAIAgents(operatorId, ` ${operatorId} , another-id `), true);
  assert.equal(canOperateAIAgents(operatorId, "0d882bf6"), false);
});
