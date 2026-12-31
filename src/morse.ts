export const MORSE: Record<string, string> = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.",
  H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.",
  O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-",
  V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  "0": "-----", "1": ".----", "2": "..---", "3": "...--", "4": "....-",
  "5": ".....", "6": "-....", "7": "--...", "8": "---..", "9": "----.",
  ".": ".-.-.-", ",": "--..--", "?": "..--..", "/": "-..-.",
};

// Koch method order: start with just two characters and add one at a time.
export const KOCH = [
  ..."KMRSUAPTLOWI.NJEF0Y,VG5/Q9ZH38B?427C1D6X",
];

export const REVERSE: Record<string, string> = Object.fromEntries(
  Object.entries(MORSE).map(([c, p]) => [p, c]),
);

export const toPattern = (text: string) => [...text].map((c) => MORSE[c] ?? "");

/** Convert an entered pattern like ".-/-..." (letters separated by "/") to text. */
export const fromPattern = (entered: string) =>
  entered
    .split("/")
    .filter(Boolean)
    .map((p) => REVERSE[p] ?? "?")
    .join("");

export const pretty = (pattern: string) =>
  [...pattern].map((s) => (s === "." ? "·" : "−")).join("");
