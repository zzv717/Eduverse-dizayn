import fs from "node:fs/promises";
import path from "node:path";

import {
  checkPermission,
  getProjectRoot,
} from "../permissions/permission-manager.js";

const ROOT = getProjectRoot();

const MAX_FILE_SIZE = 64 * 1024;
const MAX_FILES_PER_REQUEST = 10;
const MAX_LIST_RESULTS = 200;
const MAX_DEPTH = 5;

const ALLOWED_EXTENSIONS = new Set([
  ".js", ".jsx", ".mjs", ".cjs",
  ".json", ".md", ".mdx",
  ".css", ".scss",
  ".html", ".txt",
  ".sql", ".yaml", ".yml",
  ".xml", ".svg",
]);

const IGNORED_DIRECTORIES = new Set([
  "node_modules",
  ".next",
  ".git",
  ".turbo",
  "coverage",
  "dist",
  "build",
]);

function resolveProjectPath(relativePath) {
  if (
    typeof relativePath !== "string" ||
    !relativePath.trim() ||
    path.isAbsolute(relativePath)
  ) {
    throw new Error("Faqat loyiha ichidagi nisbiy yo'lga ruxsat beriladi.");
  }

  const resolved = path.resolve(ROOT, relativePath);
  const relative = path.relative(ROOT, resolved);

  if (
    relative === ".." ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    throw new Error("Loyiha tashqarisiga chiqish taqiqlangan.");
  }

  return resolved;
}

function isAllowedFile(filePath) {
  return ALLOWED_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

export async function readProjectFile(relativePath) {
  const resolved = resolveProjectPath(relativePath);
  const permission = checkPermission(relativePath, "read");

  if (!permission.allowed) {
    throw new Error(permission.reason);
  }

  const realPath = await fs.realpath(resolved);
  const relative = path.relative(ROOT, realPath);

  if (
    relative === ".." ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    throw new Error("Fayl loyiha tashqarisida joylashgan.");
  }

  if (!isAllowedFile(realPath)) {
    throw new Error("Bu fayl turi o'qishga ruxsat etilmagan.");
  }

  const stat = await fs.stat(realPath);

  if (!stat.isFile()) {
    throw new Error("Ko'rsatilgan yo'l oddiy fayl emas.");
  }

  if (stat.size > MAX_FILE_SIZE) {
    throw new Error("Fayl hajmi 64 KB chegarasidan katta.");
  }

  const content = await fs.readFile(realPath, "utf8");

  return {
    path: relative.split(path.sep).join("/"),
    size: stat.size,
    content,
  };
}

export async function readProjectFiles(relativePaths) {
  if (
    !Array.isArray(relativePaths) ||
    relativePaths.length === 0 ||
    relativePaths.length > MAX_FILES_PER_REQUEST
  ) {
    throw new Error("Bir so'rovda 1-10 ta fayl o'qish mumkin.");
  }

  const results = [];

  for (const relativePath of relativePaths) {
    results.push(await readProjectFile(relativePath));
  }

  return results;
}

export async function listProjectFiles({
  directory = ".",
  maxResults = 100,
} = {}) {
  const startPath = resolveProjectPath(directory);
  const permission = checkPermission(directory, "read");

  if (!permission.allowed) {
    throw new Error(permission.reason);
  }

  const realStart = await fs.realpath(/* turbopackIgnore: true */ startPath);
  const relativeStart = path.relative(ROOT, realStart);

  if (
    relativeStart === ".." ||
    relativeStart.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativeStart)
  ) {
    throw new Error("Loyiha tashqarisidagi papkani ko'rish taqiqlangan.");
  }

  const results = [];
  const limit = Math.min(
    Math.max(Number(maxResults) || 100, 1),
    MAX_LIST_RESULTS
  );

  async function walk(currentDirectory, depth) {
    if (depth > MAX_DEPTH || results.length >= limit) return;

    const entries = await fs.readdir(currentDirectory, {
      withFileTypes: true,
    });

    for (const entry of entries) {
      if (results.length >= limit) break;

      if (
        entry.isSymbolicLink() ||
        (entry.isDirectory() && IGNORED_DIRECTORIES.has(entry.name))
      ) {
        continue;
      }

      const fullPath = path.join(currentDirectory, entry.name);

      if (entry.isDirectory()) {
        await walk(fullPath, depth + 1);
        continue;
      }

      if (!entry.isFile() || !isAllowedFile(entry.name)) continue;

      const relativePath = path.relative(ROOT, fullPath);
      const filePermission = checkPermission(relativePath, "read");

      if (filePermission.allowed) {
        results.push(relativePath.split(path.sep).join("/"));
      }
    }
  }

  await walk(realStart, 0);

  return results;
}