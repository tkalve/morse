import { describe, expect, it } from "vitest";
import { MORSE, charOrder, fromPattern, isLetter, type Lang } from "./morse";
import { WINDOW, applyAnswer, pickItem, activeChars, maxLevel, type ModeState } from "./progress";
import en from "./words/en.json";
import nb from "./words/nb.json";
import sv from "./words/sv.json";

const base = (level = 1): ModeState => ({ level, window: [], chars: {}, wpm: 10, speedWindow: [] });
const LANGS: Lang[] = ["en", "nb", "sv"];

// deterministic pseudo-random numbers so the statistical tests cannot flake
function seeded(seed = 1) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe("morse", () => {
  it.each(LANGS)("gives every %s character its own code", (lang) => {
    const codes = charOrder(lang).map((c) => MORSE[c]);
    expect(codes.every(Boolean)).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(charOrder(lang)).size).toBe(codes.length);
  });

  it("adds the national letters with their codes", () => {
    expect(charOrder("en")).toHaveLength(40);
    for (const c of "ÆØÅ") expect(charOrder("nb")).toContain(c);
    for (const c of "ÄÖÅ") expect(charOrder("sv")).toContain(c);
    expect([MORSE.Æ, MORSE.Ø, MORSE.Å]).toEqual([".-.-", "---.", ".--.-"]);
    expect([MORSE.Ä, MORSE.Ö]).toEqual([".-.-", "---."]);
  });

  it("decodes entered patterns in the active language", () => {
    expect(fromPattern(".-/-...", "en")).toBe("AB");
    expect(fromPattern(".-.-/---./.--.-", "nb")).toBe("ÆØÅ");
    expect(fromPattern(".-.-/---./.--.-", "sv")).toBe("ÄÖÅ");
    expect(fromPattern(".-.-", "en")).toBe("?");
  });
});

describe("progression", () => {
  it("levels up after a window of accurate answers, not before", () => {
    let s = base();
    for (let i = 0; i < WINDOW - 1; i++) s = applyAnswer(s, "decode", "K", "K", "en").state;
    expect(s.level).toBe(1);
    const r = applyAnswer(s, "decode", "K", "K", "en");
    expect(r.state.level).toBe(2);
    expect(r.result.leveledUp).toBe(true);
    expect(r.state.window).toEqual([]);
  });
  it("does not level up at low accuracy", () => {
    let s = base();
    for (let i = 0; i < WINDOW; i++)
      s = applyAnswer(s, "decode", "K", i % 2 ? "K" : "M", "en").state;
    expect(s.level).toBe(1);
  });
  it("stops at the last character of the language", () => {
    for (const lang of LANGS) {
      let s = base(maxLevel(lang));
      for (let i = 0; i < WINDOW; i++) s = applyAnswer(s, "decode", "K", "K", lang).state;
      expect(s.level).toBe(maxLevel(lang));
    }
    expect(maxLevel("nb")).toBe(maxLevel("en") + 3);
  });
  it("adjusts listen speed", () => {
    let s = base();
    for (let i = 0; i < 10; i++) s = applyAnswer(s, "listen", "K", "K", "en").state;
    expect(s.wpm).toBe(11);
    for (let i = 0; i < 10; i++) s = applyAnswer(s, "listen", "K", "M", "en").state;
    expect(s.wpm).toBe(10);
  });
});

describe("picking items", () => {
  it("only uses unlocked characters, with or without words", () => {
    for (const lang of LANGS) {
      const words = { en, nb, sv }[lang];
      const rand = seeded();
      for (const level of [1, 5, 12, 25, maxLevel(lang)]) {
        const unlocked = activeChars(level, lang);
        for (let i = 0; i < 60; i++) {
          const item = pickItem(base(level), "listen", { lang, words, rand });
          expect([...item].filter((c) => !unlocked.includes(c))).toEqual([]);
        }
      }
    }
  });

  it("mostly picks real words once enough can be spelled", () => {
    const rand = seeded();
    const words = new Set(en);
    const items = Array.from({ length: 300 }, () =>
      pickItem(base(13), "decode", { lang: "en", words: en, rand }),
    );
    const share = items.filter((i) => words.has(i)).length / items.length;
    expect(share).toBeGreaterThan(0.6);
    // random groups remain in the mix so that every character is practised
    expect(share).toBeLessThan(0.98);
    expect(items.some((i) => i.includes("."))).toBe(true);
  });

  it("uses words containing the national letters", () => {
    const rand = seeded();
    const items = Array.from({ length: 400 }, () =>
      pickItem(base(maxLevel("nb")), "listen", { lang: "nb", words: nb, rand }),
    );
    const words = new Set(nb);
    expect(items.some((i) => words.has(i) && /[ÆØÅ]/.test(i))).toBe(true);
  });

  it("falls back to groups that favour consonant–vowel combinations", () => {
    // K M R S U A: no words given, two vowels unlocked
    const mixed = (rand: () => number, words?: string[]) => {
      const state = {
        ...base(5),
        chars: Object.fromEntries([..."KMRSUA"].map((c) => [c, { n: 10, ok: 10 }])),
      };
      const items = Array.from({ length: 2000 }, () =>
        pickItem(state, "decode", { lang: "en", words, rand }),
      );
      expect(items.every((i) => i.length === 2)).toBe(true);
      return items.filter((i) => /[UA]/.test(i) && /[KMRS]/.test(i)).length / items.length;
    };
    // picking both characters independently would mix a vowel and a consonant in under half of the groups
    expect(mixed(seeded())).toBeGreaterThan(0.65);
    // too few usable words to be worth using
    expect(mixed(seeded(), ["US", "AS", "ZOO"])).toBeGreaterThan(0.65);
  });
});

describe("extracted word lists", () => {
  it.each([
    ["en", en],
    ["nb", nb],
    ["sv", sv],
  ] as const)("%s holds only short, letter-only words", (lang, words) => {
    expect(words.length).toBeGreaterThan(1000);
    expect(words.length).toBeLessThan(6000);
    for (const w of words) {
      expect(w.length).toBeGreaterThanOrEqual(2);
      expect(w.length).toBeLessThanOrEqual(5);
      expect([...w].filter((c) => !isLetter(c, lang))).toEqual([]);
    }
    expect(new Set(words).size).toBe(words.length);
  });
});
