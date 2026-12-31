export type Lang = "en" | "nb" | "sv";

const BASE: Record<string, string> = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  "0": "-----",
  "1": ".----",
  "2": "..---",
  "3": "...--",
  "4": "....-",
  "5": ".....",
  "6": "-....",
  "7": "--...",
  "8": "---..",
  "9": "----.",
  ".": ".-.-.-",
  ",": "--..--",
  "?": "..--..",
  "/": "-..-.",
};

/** National letters, listed in the order they are introduced. */
const NATIONAL: Record<Lang, Record<string, string>> = {
  en: {},
  nb: { Å: ".--.-", Ø: "---.", Æ: ".-.-" },
  sv: { Ä: ".-.-", Å: ".--.-", Ö: "---." },
};

/** Character → code, for every character of every language. */
export const MORSE: Record<string, string> = { ...BASE, ...NATIONAL.nb, ...NATIONAL.sv };

// Koch method order: start with just two characters and add one at a time.
const KOCH = [..."KMRSUAPTLOWI.NJEF0Y,VG5/Q9ZH38B?427C1D6X"];

// The national letters are slotted into the Koch order after these characters.
const NATIONAL_AFTER = ["F", "G", "H"];

const ALPHABET: Record<Lang, string> = {
  en: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  nb: "ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅ",
  sv: "ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ",
};

function build(lang: Lang) {
  const order = [...KOCH];
  Object.keys(NATIONAL[lang]).forEach((c, i) =>
    order.splice(order.indexOf(NATIONAL_AFTER[i]) + 1, 0, c),
  );
  const reverse = Object.fromEntries(order.map((c) => [MORSE[c], c]));
  return {
    order,
    reverse,
    vowels: new Set([..."AEIOUY", ...Object.keys(NATIONAL[lang])]),
    letters: new Set(ALPHABET[lang]),
    alphabetical: [...ALPHABET[lang], ..."0123456789.,?/"],
  };
}

const LANGUAGES: Record<Lang, ReturnType<typeof build>> = {
  en: build("en"),
  nb: build("nb"),
  sv: build("sv"),
};

/** The order in which characters are unlocked. */
export const charOrder = (lang: Lang) => LANGUAGES[lang].order;

/** Every character of the language in dictionary order, for reference tables. */
export const alphabetical = (lang: Lang) => LANGUAGES[lang].alphabetical;
export const isVowel = (c: string, lang: Lang) => LANGUAGES[lang].vowels.has(c);
export const isLetter = (c: string, lang: Lang) => LANGUAGES[lang].letters.has(c);

/** Code → character. Depends on the language: .-.- is Æ in Norwegian but Ä in Swedish. */
export const reverse = (lang: Lang) => LANGUAGES[lang].reverse;

/** Convert an entered pattern like ".-/-..." (letters separated by "/") to text. */
export const fromPattern = (entered: string, lang: Lang) =>
  entered
    .split("/")
    .filter(Boolean)
    .map((p) => reverse(lang)[p] ?? "?")
    .join("");

export const pretty = (pattern: string) =>
  [...pattern].map((s) => (s === "." ? "·" : "−")).join("");
