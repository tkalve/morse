import { MORSE } from "./morse";

let ctx: AudioContext | null = null;
let stopCurrent: (() => void) | null = null;

function getCtx() {
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

const FREQ = 600;

/** Warm up audio inside a user gesture (required on iOS). */
export const unlockAudio = () => void getCtx();

/** Whether the browser will let us play without a further user gesture. */
export const audioAllowed = () => navigator.userActivation?.hasBeenActive ?? true;

export function stopAudio() {
  stopCurrent?.();
  stopCurrent = null;
}

/**
 * Play text as Morse with Farnsworth timing: characters are sent at
 * `charWpm`, gaps are stretched so the overall speed equals `wpm`.
 * Resolves when playback ends (or is stopped).
 */
export function playMorse(text: string, wpm: number, charWpm = Math.max(18, wpm)) {
  stopAudio();
  const c = getCtx();
  const unit = 1.2 / charWpm;
  const extra = Math.max(0, (60 * charWpm - 37.2 * wpm) / (charWpm * wpm));
  const charGap = (3 * extra) / 19 + 3 * unit;
  const wordGap = (7 * extra) / 19 + 7 * unit;

  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.frequency.value = FREQ;
  gain.gain.value = 0;
  osc.connect(gain).connect(c.destination);

  let t = c.currentTime + 0.15;
  const ramp = 0.004;
  const tone = (len: number) => {
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.5, t + ramp);
    gain.gain.setValueAtTime(0.5, t + len - ramp);
    gain.gain.linearRampToValueAtTime(0, t + len);
    t += len;
  };

  [...text].forEach((ch, ci) => {
    if (ch === " ") {
      t += wordGap - charGap;
      return;
    }
    const pattern = MORSE[ch] ?? "";
    [...pattern].forEach((s, i) => {
      tone(s === "." ? unit : 3 * unit);
      if (i < pattern.length - 1) t += unit;
    });
    if (ci < text.length - 1) t += charGap;
  });

  osc.start();
  osc.stop(t + 0.05);

  return new Promise<void>((resolve) => {
    const done = () => {
      if (stopCurrent === stop) stopCurrent = null;
      resolve();
    };
    const stop = () => {
      try {
        osc.stop();
      } catch {
        /* already stopped */
      }
      osc.disconnect();
      done();
    };
    stopCurrent = stop;
    osc.onended = done;
  });
}
