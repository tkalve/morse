import { describe, expect, it } from "vitest";
import { KOCH, MORSE, REVERSE, fromPattern } from "./morse";
import { WINDOW, applyAnswer, pickItem, activeChars, type ModeState } from "./progress";

const base = (): ModeState => ({ level: 1, window: [], chars: {}, wpm: 10, speedWindow: [] });

describe("morse", () => {
  it("has unique codes for every Koch character", () => {
    KOCH.forEach((c) => expect(MORSE[c]).toBeTruthy());
    expect(Object.keys(REVERSE).length).toBe(Object.keys(MORSE).length);
    expect(fromPattern(".-/-...")).toBe("AB");
  });
});

describe("progression", () => {
  it("levels up after a window of accurate answers, not before", () => {
    let s = base();
    for (let i = 0; i < WINDOW - 1; i++) s = applyAnswer(s, "decode", "K", "K").state;
    expect(s.level).toBe(1);
    const r = applyAnswer(s, "decode", "K", "K");
    expect(r.state.level).toBe(2);
    expect(r.result.leveledUp).toBe(true);
    expect(r.state.window).toEqual([]);
  });
  it("does not level up at low accuracy", () => {
    let s = base();
    for (let i = 0; i < WINDOW; i++) s = applyAnswer(s, "decode", "K", i % 2 ? "K" : "M").state;
    expect(s.level).toBe(1);
  });
  it("adjusts listen speed", () => {
    let s = base();
    for (let i = 0; i < 10; i++) s = applyAnswer(s, "listen", "K", "K").state;
    expect(s.wpm).toBe(11);
    for (let i = 0; i < 10; i++) s = applyAnswer(s, "listen", "K", "M").state;
    expect(s.wpm).toBe(10);
  });
  it("only picks unlocked characters", () => {
    const s = { ...base(), level: 5 };
    for (let i = 0; i < 50; i++)
      expect([...pickItem(s, "decode")].every((c) => activeChars(5).includes(c))).toBe(true);
  });
});
