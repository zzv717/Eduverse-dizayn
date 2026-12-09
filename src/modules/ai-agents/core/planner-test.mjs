import { runAgent } from "./agent-runner.js";

const result = await runAgent({
  agentId: "planner",
  task: "EDUVERSE loyihasi uchun AI Agentlar boshqaruv panelini yaratish rejasini tuz."
});

console.log("SUCCESS:", result.success);
console.log("AGENT:", result.agentName);

if (result.success) {
  console.log("RESULT:", JSON.stringify(result.result, null, 2));
} else {
  console.log("ERROR:", result.error);
}