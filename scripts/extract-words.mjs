// Extracts short training words from the raw lists in wordlists/ into
// src/words/<lang>.json, which the app loads on demand.
//
//   npm run words
//
// Only lines made up purely of the language's letters are kept (no digits,
// hyphens, spaces, accents or other symbols), limited to MIN..MAX letters.
// The swear-word lists are there to make sure swear words are included: they
// are filtered the same way and then always kept.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIN = 2;
const MAX = 5;
// Words up to this length are always kept: they are the ones usable at early levels.
const KEEP_ALL = 3;
// Longer words are thinned out to at most this many per language.
const LIMIT = 3500;

const LANGUAGES = {
  en: { words: "english-wordlist.txt", swear: "english-swearwords.txt", letters: "a-z" },
  nb: { words: "norwegian-wordlist.txt", swear: "norwegian-swearwords.txt", letters: "a-zæøå" },
  sv: { words: "swedish-wordlist.txt", swear: "swedish-swearwords.txt", letters: "a-zåäö" },
};

const lines = (file) =>
  readFileSync(join(root, "wordlists", file), "utf8")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim().toLowerCase())
    .filter(Boolean);

mkdirSync(join(root, "src", "words"), { recursive: true });

for (const [lang, files] of Object.entries(LANGUAGES)) {
  const valid = new RegExp(`^[${files.letters}]{${MIN},${MAX}}$`);
  const swear = new Set(lines(files.swear).filter((w) => valid.test(w)));
  const all = [...new Set(lines(files.words).filter((w) => valid.test(w)))];
  const short = all.filter((w) => w.length <= KEEP_ALL);
  let long = all.filter((w) => w.length > KEEP_ALL);
  if (long.length > LIMIT) {
    // English is ordered by frequency, so keep the most common words; the
    // alphabetical lists are sampled evenly to keep every starting letter.
    const n = long.length;
    long =
      lang === "en"
        ? long.slice(0, LIMIT)
        : long.filter((_, i) => Math.floor(((i + 1) * LIMIT) / n) !== Math.floor((i * LIMIT) / n));
  }
  const words = [...new Set([...short, ...long, ...swear])].map((w) => w.toUpperCase()).sort();
  writeFileSync(join(root, "src", "words", `${lang}.json`), JSON.stringify(words) + "\n");
  const byLength = {};
  for (const w of words) byLength[w.length] = (byLength[w.length] ?? 0) + 1;
  console.log(
    `${lang}: ${words.length} words (of ${all.length} short words found, plus ${swear.size} swear words)`,
    byLength,
  );
}
