import type { Lang } from "./morse";

// One chunk per language, fetched only when that language is used.
const loaders: Record<Lang, () => Promise<{ default: string[] }>> = {
  en: () => import("./words/en.json"),
  nb: () => import("./words/nb.json"),
  sv: () => import("./words/sv.json"),
};

const loaded: Partial<Record<Lang, string[]>> = {};
const pending: Partial<Record<Lang, Promise<string[]>>> = {};

export function loadWords(lang: Lang) {
  return (pending[lang] ??= loaders[lang]().then(
    (m) => (loaded[lang] = m.default),
    () => {
      delete pending[lang];
      return [];
    },
  ));
}

/** Words for the language, or none while they are still loading. */
export const getWords = (lang: Lang) => loaded[lang] ?? [];
