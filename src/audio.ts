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

/** Sound the key tone until the returned function is called. */
export function startTone() {
  stopAudio();
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.frequency.value = FREQ;
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(0.5, c.currentTime + 0.004);
  osc.connect(gain).connect(c.destination);
  osc.start();
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (stopCurrent === stop) stopCurrent = null;
    gain.gain.cancelScheduledValues(c.currentTime);
    gain.gain.setValueAtTime(gain.gain.value, c.currentTime);
    gain.gain.linearRampToValueAtTime(0, c.currentTime + 0.004);
    osc.stop(c.currentTime + 0.02);
  };
  stopCurrent = stop;
  return stop;
}

/**
 * Play text as Morse with Farnsworth timing: characters are sent at
 * `charWpm`, gaps are stretched so the overall speed equals `wpm`.
 * `onTone` is called with -1 when playback starts, then with the index of each
 * dit/dah as it sounds, and with null once playback is over. Resolves when playback ends (or is stopped).
 */
export function playMorse(text: string, wpm: number, onTone?: (index: number | null) => void) {
  stopAudio();
  const c = getCtx();
  const charWpm = Math.max(18, wpm);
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
  const starts: number[] = [];
  const tone = (len: number) => {
    starts.push(t);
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

  // Follow the audio clock so the highlight stays in step with what is heard.
  let frame = 0;
  let shown = -1;
  const follow = () => {
    const now = c.currentTime - (c.outputLatency || 0);
    let i = shown;
    while (i + 1 < starts.length && starts[i + 1] <= now) i++;
    if (i !== shown) onTone!((shown = i));
    frame = requestAnimationFrame(follow);
  };
  if (onTone) {
    onTone(-1);
    frame = requestAnimationFrame(follow);
  }

  return new Promise<void>((resolve) => {
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(frame);
      onTone?.(null);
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
