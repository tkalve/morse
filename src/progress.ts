import { useSyncExternalStore } from "react";
import { charOrder, isLetter, isVowel, type Lang } from "./morse";

export type Mode = "decode" | "encode" | "listen";

export const WINDOW = 20;
export const LEVEL_UP_ACCURACY = 0.9;
export const maxLevel = (lang: Lang) => charOrder(lang).length - 1;

export interface CharStat {
  n: number;
  ok: number;
}

export interface ModeState {
  level: number; // number of active characters = level + 1
  window: boolean[]; // recent item outcomes at the current level
  chars: Record<string, CharStat>;
  wpm: number; // listen mode only: effective (Farnsworth) speed
  speedWindow: boolean[];
}

export type Progress = Record<Mode, ModeState>;

export const WPM_MIN = 5;
export const WPM_MAX = 25;

const fresh = (): ModeState => ({
  level: 1,
  window: [],
  chars: {},
  wpm: 10,
  speedWindow: [],
});

const freshAll = (): Progress => ({
  decode: fresh(),
  encode: fresh(),
  listen: fresh(),
});

export const activeChars = (level: number, lang: Lang) => charOrder(lang).slice(0, level + 1);

export function groupLength(mode: Mode, level: number) {
  if (mode === "encode") return level < 8 ? 1 : level < 20 ? 2 : 3;
  return level < 4 ? 1 : level < 10 ? 2 : level < 20 ? 3 : mode === "listen" ? 5 : 4;
}

export const accuracy = (w: boolean[]) =>
  w.length ? w.filter(Boolean).length / w.length : 0;

export function charAccuracy(s: CharStat | undefined) {
  return s && s.n > 0 ? s.ok / s.n : undefined;
}

export interface PickOptions {
  lang: Lang;
  /** Words of the language; only those spelled with unlocked characters are used. */
  words?: string[];
  rand?: () => number;
  previous?: string;
}

// With fewer usable words than this the same ones would come up constantly.
const MIN_WORDS = 4;

/**
 * Pick the next item. Real words are used when enough of them can be spelled
 * with the unlocked characters; otherwise (and now and then anyway, so that
 * digits and punctuation get practised) a random group that favours
 * consonant–vowel combinations. Both favour the newest and weakest characters.
 */
export function pickItem(state: ModeState, mode: Mode, { lang, words = [], rand = Math.random, previous }: PickOptions) {
  const chars = activeChars(state.level, lang);
  const newest = chars[chars.length - 1];
  const weight: Record<string, number> = {};
  for (const c of chars) {
    const s = state.chars[c];
    weight[c] = (!s || s.n < 5 ? 4 : 1 + 4 * (1 - s.ok / s.n)) * (c === newest ? 2 : 1);
  }
  const len = groupLength(mode, state.level);

  const weighted = <T,>(items: T[], w: (item: T) => number) => {
    const weights = items.map(w);
    let r = rand() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r < 0) return items[i];
    }
    return items[items.length - 1];
  };

  const group = () => {
    let out = "";
    for (let i = 0; i < len; i++) {
      const prev = out[i - 1];
      out += weighted(chars, (c) => {
        if (!prev || !isLetter(prev, lang) || !isLetter(c, lang)) return weight[c];
        // after a consonant a vowel is preferred, and the other way round
        if (isVowel(prev, lang)) return weight[c] * (isVowel(c, lang) ? 0.5 : 2);
        return weight[c] * (isVowel(c, lang) ? 3 : 1);
      });
    }
    return out;
  };

  const usable =
    len < 2 ? [] : words.filter((w) => w.length <= len && [...w].every((c) => c in weight));
  const wordShare =
    usable.length < MIN_WORDS ? 0 : usable.some((w) => w.includes(newest)) ? 0.8 : 0.5;
  const word = () =>
    weighted(usable, (w) => {
      let sum = 0;
      for (const c of w) sum += weight[c];
      return (sum / w.length) * (w.length === len ? 2 : 1);
    });

  let item = "";
  for (let tries = 0; tries < 5; tries++) {
    item = rand() < wordShare ? word() : group();
    if (item !== previous) break;
  }
  return item;
}

export interface AnswerResult {
  correct: boolean;
  leveledUp: boolean;
  wpmChange: number;
}

/** Pure update of a mode's state after an answer. */
export function applyAnswer(
  state: ModeState,
  mode: Mode,
  target: string,
  answer: string,
  lang: Lang,
): { state: ModeState; result: AnswerResult } {
  const correct = target === answer;
  const chars = { ...state.chars };
  [...target].forEach((c, i) => {
    const s = chars[c] ?? { n: 0, ok: 0 };
    chars[c] = { n: s.n + 1, ok: s.ok + (answer[i] === c ? 1 : 0) };
  });

  let level = state.level;
  let window = [...state.window, correct].slice(-WINDOW);
  let leveledUp = false;
  if (
    window.length >= WINDOW &&
    accuracy(window) >= LEVEL_UP_ACCURACY &&
    level < maxLevel(lang)
  ) {
    level++;
    window = [];
    leveledUp = true;
  }

  let wpm = state.wpm;
  let speedWindow = [...state.speedWindow, correct];
  let wpmChange = 0;
  if (mode === "listen" && speedWindow.length >= 10) {
    const acc = accuracy(speedWindow);
    if (acc >= 0.9 && wpm < WPM_MAX) wpmChange = 1;
    else if (acc < 0.6 && wpm > WPM_MIN) wpmChange = -1;
    wpm += wpmChange;
    speedWindow = [];
  }

  return {
    state: { level, window, chars, wpm, speedWindow },
    result: { correct, leveledUp, wpmChange },
  };
}

const KEY = "morse:v1";

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...freshAll(), ...JSON.parse(raw) };
  } catch {
    /* ignore corrupt or unavailable storage */
  }
  return freshAll();
}

let current: Progress = load();
const listeners = new Set<() => void>();

function set(next: Progress) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function recordAnswer(mode: Mode, target: string, answer: string, lang: Lang) {
  const { state, result } = applyAnswer(current[mode], mode, target, answer, lang);
  set({ ...current, [mode]: state });
  return result;
}

export const resetProgress = () => set(freshAll());

export function useProgress() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
  );
}

export const getState = (mode: Mode) => current[mode];
