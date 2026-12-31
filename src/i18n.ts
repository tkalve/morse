import i18n from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
import type { Lang } from "./morse";
import { loadWords } from "./words";
import { en } from "./locales/en";
import { nb } from "./locales/nb";
import { sv } from "./locales/sv";

export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: "en", label: "English" },
  { code: "nb", label: "Norsk" },
  { code: "sv", label: "Svenska" },
];

const KEY = "morse:lang";
const isLang = (v: unknown): v is Lang => LANGUAGES.some((l) => l.code === v);

function initialLanguage(): Lang {
  try {
    const stored = localStorage.getItem(KEY);
    if (isLang(stored)) return stored;
  } catch {
    /* ignore unavailable storage */
  }
  for (const tag of navigator.languages ?? [navigator.language]) {
    const base = tag.toLowerCase().split("-")[0];
    if (base === "nb" || base === "nn" || base === "no") return "nb";
    if (isLang(base)) return base;
  }
  return "en";
}

const apply = (lang: Lang) => {
  document.documentElement.lang = lang;
  void loadWords(lang);
};

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, nb: { translation: nb }, sv: { translation: sv } },
  lng: initialLanguage(),
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  initAsync: false,
});
apply(i18n.language as Lang);

export function setLanguage(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
  apply(lang);
  void i18n.changeLanguage(lang);
}

/** The active language; re-renders the component when it changes. */
export function useLang() {
  return useTranslation().i18n.language as Lang;
}
