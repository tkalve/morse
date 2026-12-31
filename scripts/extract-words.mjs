// Extracts short training words from the raw lists in wordlists/ into
// src/words/<lang>.json, which the app loads on demand.
//
//   npm run words
//
// For each language it reads wordlists/<language>.txt and, when it exists,
// swears/<language>-swears.txt (one word per line), e.g. wordlists/english.txt
// and swears/english-swears.txt. Languages without a word list are skipped and
// keep whatever was extracted for them before.
//
// Only lines made up purely of the language's letters are kept (no digits,
// hyphens, spaces, accents or other symbols), limited to MIN..MAX letters.
// The swear-word lists are there to make sure swear words are included: they
// are filtered the same way and then always kept.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIN = 2;
const MAX = 5;
// Words up to this length are always kept: they are the ones usable at early levels.
const KEEP_ALL = 3;
// Longer words are thinned out to at most this many per language.
const LIMIT = 3500;

// Language → the app's language code and the letters a word may consist of.
const LANGUAGES = {
  english: { code: "en", letters: "a-z" },
  norwegian: { code: "nb", letters: "a-zæøå" },
  nynorsk: { code: "nn", letters: "a-zæøå" },
  swedish: { code: "sv", letters: "a-zåäö" },
};

const SOURCES = [
  ["English words", "https://github.com/first20hours/google-10000-english"],
  ["Swear words", "https://github.com/saadeghi/curse"],
  ["Norwegian words", "https://github.com/0301/ordliste"],
  ["Swedish words", "https://github.com/martinlindhe/wordlist_swedish"],
];

const wordFile = (language) => join("wordlists", `${language}.txt`);
const swearFile = (language) => join("wordlists", `${language}-swears.txt`);
const exists = (file) => existsSync(join(root, file));

const languages = Object.keys(LANGUAGES);
const available = languages.filter((language) => exists(wordFile(language)));
const skipped = languages.filter((language) => !available.includes(language));

if (!available.length) {
  console.error(
    [
      "The raw word lists are not part of this repository, so there is nothing to extract from yet.",
      "",
      "Add one or more of these, one word per line:",
      ...languages.map((l) => `  - ${wordFile(l).padEnd(24)} (and optionally ${swearFile(l)})`),
      "",
      "These are good places to get them:",
      ...SOURCES.map(([what, url]) => `  - ${what.padEnd(16)} ${url}`),
      "",
      "The app itself does not need them: the extracted words in src/words/ are committed.",
    ].join("\n"),
  );
  process.exit(1);
}

const lines = (file) =>
  readFileSync(join(root, file), "utf8")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim().toLowerCase())
    .filter(Boolean);

mkdirSync(join(root, "src", "words"), { recursive: true });

for (const language of available) {
  const { code, letters } = LANGUAGES[language];
  const valid = new RegExp(`^[${letters}]{${MIN},${MAX}}$`);
  const hasSwears = exists(swearFile(language));
  const swear = new Set(hasSwears ? lines(swearFile(language)).filter((w) => valid.test(w)) : []);
  const all = [...new Set(lines(wordFile(language)).filter((w) => valid.test(w)))];
  const short = all.filter((w) => w.length <= KEEP_ALL);
  let long = all.filter((w) => w.length > KEEP_ALL);
  if (long.length > LIMIT) {
    // English is ordered by frequency, so keep the most common words; the
    // alphabetical lists are sampled evenly to keep every starting letter.
    const n = long.length;
    long =
      language === "english"
        ? long.slice(0, LIMIT)
        : long.filter((_, i) => Math.floor(((i + 1) * LIMIT) / n) !== Math.floor((i * LIMIT) / n));
  }
  const words = [...new Set([...short, ...long, ...swear])].map((w) => w.toUpperCase()).sort();
  writeFileSync(join(root, "src", "words", `${code}.json`), JSON.stringify(words) + "\n");
  const byLength = {};
  for (const w of words) byLength[w.length] = (byLength[w.length] ?? 0) + 1;
  const swears = hasSwears ? `${swear.size} swear words` : `no swear words`;
  console.log(`${language}: ${words.length} words (${swears})`, byLength);
}

for (const language of skipped) console.log(`${language}: skipped, no ${wordFile(language)}`);
