export const SUPPORTED_LANGUAGES = ["uz", "ru", "en"];
export const LANGUAGE_STORAGE_KEY = "eduverse-language";

export function getSavedLanguage() {
  if (typeof window === "undefined") return "uz";
  try {
    const value = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return SUPPORTED_LANGUAGES.includes(value) ? value : "uz";
  } catch {
    return "uz";
  }
}

export function saveLanguage(language) {
  if (!SUPPORTED_LANGUAGES.includes(language)) return;
  if (typeof document !== "undefined") document.documentElement.lang = language;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Keep the current session usable when browser storage is disabled.
  }
}
