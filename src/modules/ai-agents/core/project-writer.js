import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

import { getProjectRoot } from "../permissions/permission-manager.js";
import { consumeApprovedApproval } from "./approval-manager.js";

const ROOT = getProjectRoot();
const MAX_FILE_SIZE = 64 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  ".js", ".jsx", ".mjs", ".cjs",
  ".json", ".md", ".mdx",
  ".css", ".scss", ".html", ".txt",
  ".sql", ".yaml", ".yml", ".xml", ".svg",
]);

const PROTECTED_NAMES = [
  /^\.env(?:$|\.)/i,
  /^\.npmrc$/i,
  /^\.netrc$/i,
  /\.(?:pem|key|p12|pfx)$/i,
  /^id_(?:rsa|ed25519)$/i,
  /^credentials(?:\.|$)/i,
  /^secrets?(?:\.|$)/i,
];

function isInsideRoot(target) {
  const relative = path.relative(ROOT, target);

  return (
    relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}

function validatePath(relativePath) {
  if (
    typeof relativePath !== "string" ||
    !relativePath.trim() ||
    path.isAbsolute(relativePath)
  ) {
    throw new Error("Noto'g'ri fayl yo'li.");
  }

  const target = path.resolve(ROOT, relativePath);

  if (!isInsideRoot(target)) {
    throw new Error("Loyiha tashqarisiga yozish taqiqlangan.");
  }

  if (
    relativePath.split(/[\\/]+/).some((part) =>
      PROTECTED_NAMES.some((pattern) => pattern.test(part))
    )
  ) {
    throw new Error("Maxfiy fayllarni o'zgartirish taqiqlangan.");
  }

  if (!ALLOWED_EXTENSIONS.has(path.extname(target).toLowerCase())) {
    throw new Error("Bu fayl turiga yozishga ruxsat berilmagan.");
  }

  return target;
}

function validateContent(content) {
  if (
    typeof content !== "string" ||
    Buffer.byteLength(content, "utf8") > MAX_FILE_SIZE
  ) {
    throw new Error("Fayl kontenti 64 KB chegarasidan oshdi.");
  }
}

export async function writeProjectFile({
  filePath,
  content,
  action,
  approvalId,
  taskId,
  userId,
  agent,
}) {
  if (!["create", "update"].includes(action)) {
    throw new Error("Amal faqat create yoki update bo'lishi mumkin.");
  }

  validateContent(content);

  const requestedTarget = validatePath(filePath);
  const parent = path.dirname(requestedTarget);

  const realParent = await fs.realpath(parent);

  if (!isInsideRoot(realParent)) {
    throw new Error("Fayl papkasi loyiha tashqarisida.");
  }

  const stat = await fs.stat(realParent);

  if (!stat.isDirectory()) {
    throw new Error("Fayl papkasi noto'g'ri.");
  }

  // Haqiqiy papka yo'lidan foydalanamiz.
  const target = path.join(realParent, path.basename(requestedTarget));

  if (!isInsideRoot(target)) {
    throw new Error("Fayl loyiha tashqarisida.");
  }

  const relativePath = path.relative(ROOT, target);

  if (
    relativePath.split(path.sep).some((part) =>
      PROTECTED_NAMES.some((pattern) => pattern.test(part))
    )
  ) {
    throw new Error("Maxfiy fayllarni o'zgartirish taqiqlangan.");
  }

  const extension = path.extname(target).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(extension)) {
    throw new Error("Bu fayl turiga yozishga ruxsat berilmagan.");
  }

  let existing = false;

  try {
    const targetStat = await fs.lstat(target);

    if (targetStat.isSymbolicLink() || !targetStat.isFile()) {
      throw new Error("Faqat oddiy fayllarni o'zgartirish mumkin.");
    }

    existing = true;
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }

  if (action === "create" && existing) {
    throw new Error("Fayl allaqachon mavjud.");
  }

  if (action === "update" && !existing) {
    throw new Error("Yangilanadigan fayl topilmadi.");
  }

  // Approval yozuvidagi target bilan bir xil format.
  const approvalTarget = relativePath
    .split(path.sep)
    .join("/");

  // Tasdiq aynan shu fayl va amal uchun sarflanadi.
  await consumeApprovedApproval({
    approvalId,
    taskId,
    userId,
    agent,
    action: action === "create" ? "create" : "write",
    target: approvalTarget,
  });

  const tempPath = path.join(
    realParent,
    `.eduverse-${randomUUID()}.tmp`
  );

  try {
    await fs.writeFile(tempPath, content, {
      encoding: "utf8",
      flag: "wx",
    });

    if (action === "create") {
      await fs.link(tempPath, target);
      await fs.unlink(tempPath);
    } else {
      await fs.rename(tempPath, target);
    }
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => {});
    throw error;
  }

  return {
    success: true,
    path: approvalTarget,
    action,
    size: Buffer.byteLength(content, "utf8"),
  };
}