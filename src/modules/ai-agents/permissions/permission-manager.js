import fs from "node:fs";
import path from "node:path";

const PROJECT_ROOT = fs.realpathSync(path.resolve(/* turbopackIgnore: true */ process.cwd()));

const persistentGrants = new Map();
const oneTimeGrants = new Set();

const ALLOWED_ACTIONS = new Set([
  "read",
  "write",
  "create",
  "delete",
  "execute",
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

function normalizePath(targetPath) {
  if (typeof targetPath !== "string" || !targetPath.trim()) {
    throw new Error("Papka yo'li noto'g'ri.");
  }

  return path.resolve(PROJECT_ROOT, targetPath);
}

// Mavjud bo'lmagan fayl uchun ham eng yaqin mavjud
// papkaning haqiqiy yo'lini tekshiradi.
function getCanonicalPath(targetPath) {
  let current = normalizePath(targetPath);
  const remaining = [];

  while (true) {
    try {
      const realPath = fs.realpathSync.native(current);

      return path.resolve(realPath, ...remaining.reverse());
    } catch (error) {
      if (error.code !== "ENOENT" && error.code !== "ENOTDIR") {
        throw new Error("Fayl yo'lini xavfsiz tekshirib bo'lmadi.");
      }

      const parent = path.dirname(current);

      if (parent === current) {
        throw new Error("Fayl yo'lini aniqlab bo'lmadi.");
      }

      remaining.push(path.basename(current));
      current = parent;
    }
  }
}

function isInsideProject(targetPath) {
  const relative = path.relative(PROJECT_ROOT, targetPath);

  return (
    relative === "" ||
    (!relative.startsWith(`..${path.sep}`) &&
      relative !== ".." &&
      !path.isAbsolute(relative))
  );
}

function isProtectedPath(targetPath) {
  const parts = targetPath.split(path.sep);

  return parts.some((part) =>
    PROTECTED_NAMES.some((pattern) => pattern.test(part))
  );
}

function makeKey(targetPath, action) {
  return JSON.stringify([targetPath, action]);
}

export function checkPermission(targetPath, action) {
  if (!ALLOWED_ACTIONS.has(action)) {
    return {
      allowed: false,
      reason: "Noma'lum amal.",
    };
  }

  let resolvedPath;

  try {
    resolvedPath = getCanonicalPath(targetPath);
  } catch {
    return {
      allowed: false,
      reason: "Fayl yo'lini xavfsiz tekshirib bo'lmadi.",
    };
  }

  if (action === "read" && isProtectedPath(resolvedPath)) {
    return {
      allowed: false,
      reason: "Maxfiy fayllarni o'qishga ruxsat berilmaydi.",
    };
  }

  const key = makeKey(resolvedPath, action);

  if (persistentGrants.has(key)) {
    return {
      allowed: true,
      grantType: "persistent",
    };
  }

  if (oneTimeGrants.has(key)) {
    oneTimeGrants.delete(key);

    return {
      allowed: true,
      grantType: "one-time",
    };
  }

  if (isInsideProject(resolvedPath) && action === "read") {
    return {
      allowed: true,
      grantType: "project-scope",
    };
  }

  return {
    allowed: false,
    requiresApproval: true,
    target: resolvedPath,
    action,
    reason: isInsideProject(resolvedPath)
      ? "Bu amal uchun foydalanuvchi tasdig'i kerak."
      : "Loyiha tashqarisidagi yo'l uchun alohida ruxsat kerak.",
  };
}

// Bu funksiya faqat autentifikatsiyadan o'tgan foydalanuvchining
// tasdiqlangan qaroridan keyin server tomonidan chaqirilishi kerak.
export function grantPermission(targetPath, action, type) {
  if (!ALLOWED_ACTIONS.has(action)) {
    throw new Error("Noma'lum amal.");
  }

  if (!["one-time", "persistent"].includes(type)) {
    throw new Error("Ruxsat turi noto'g'ri.");
  }

  const resolvedPath = getCanonicalPath(targetPath);

  if (action === "read" && isProtectedPath(resolvedPath)) {
    throw new Error("Maxfiy fayllarga o'qish ruxsatini berib bo'lmaydi.");
  }

  const key = makeKey(resolvedPath, action);

  if (type === "one-time") {
    oneTimeGrants.add(key);
  } else {
    persistentGrants.set(key, {
      path: resolvedPath,
      action,
      grantedAt: new Date().toISOString(),
      type: "persistent",
    });
  }

  return {
    success: true,
    path: resolvedPath,
    action,
    type,
  };
}

export function revokePermission(targetPath, action) {
  if (!ALLOWED_ACTIONS.has(action)) {
    throw new Error("Noma'lum amal.");
  }

  const resolvedPath = getCanonicalPath(targetPath);
  const key = makeKey(resolvedPath, action);

  const persistentRemoved = persistentGrants.delete(key);
  const temporaryRemoved = oneTimeGrants.delete(key);

  return {
    success: persistentRemoved || temporaryRemoved,
  };
}

export function listPermissions() {
  return Array.from(persistentGrants.values()).map(
    (permission) => ({ ...permission })
  );
}

export function getProjectRoot() {
  return PROJECT_ROOT;
}