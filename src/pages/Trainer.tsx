import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { FaHeadphones, FaPlay } from "react-icons/fa6";
import { MORSE, fromPattern, pretty } from "../morse";
import { MODES } from "../modes";
import { Pattern, RawPattern } from "../components/Pattern";
import { audioAllowed, playMorse, stopAudio, unlockAudio } from "../audio";
import {
  MAX_LEVEL,
  WINDOW,
  accuracy,
  activeChars,
  getState,
  pickItem,
  recordAnswer,
  useProgress,
  type Mode,
} from "../progress";

const AUTO_KEY = "morse:auto";
const LONG_PRESS_MS = 500;

interface Result {
  correct: boolean;
  given: string;
}

export function Trainer({ mode }: { mode: Mode }) {
  const state = useProgress()[mode];
  const [item, setItem] = useState(() => pickItem(getState(mode), mode));
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [started, setStarted] = useState(mode !== "listen");
  const [notice, setNotice] = useState("");
  const [speedNote, setSpeedNote] = useState("");
  const [auto, setAuto] = useState(() => {
    try {
      return localStorage.getItem(AUTO_KEY) === "1";
    } catch {
      return false;
    }
  });
  const hold = useRef<number>(undefined);
  const held = useRef(false);
  const timer = useRef<number>(undefined);
  const info = MODES.find((m) => m.mode === mode)!;
  const chars = activeChars(state.level);

  const next = useCallback(() => {
    window.clearTimeout(timer.current);
    setItem((prev) => pickItem(getState(mode), mode, Math.random, prev));
    setAnswer("");
    setResult(null);
    setNotice("");
    setSpeedNote("");
  }, [mode]);

  useEffect(() => () => {
    window.clearTimeout(timer.current);
    window.clearTimeout(hold.current);
    stopAudio();
  }, []);

  const wpm = state.wpm;
  const play = useCallback(
    () => void playMorse(item, mode === "listen" ? wpm : 12),
    [item, wpm, mode],
  );

  // Listen mode always plays new items; decode plays them when auto mode is on.
  useEffect(() => {
    if (result) return;
    if (mode === "listen" ? started : mode === "decode" && auto && audioAllowed()) play();
    // only replay when the item changes, not when speed changes mid-item
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, started]);

  const listenKey = {
    onPointerDown: () => {
      held.current = false;
      if (mode !== "decode") return;
      hold.current = window.setTimeout(() => {
        held.current = true;
        const on = !auto;
        setAuto(on);
        try {
          localStorage.setItem(AUTO_KEY, on ? "1" : "0");
        } catch {
          /* ignore */
        }
        setNotice(`Auto listen ${on ? "on" : "off"}`);
        navigator.vibrate?.(20);
      }, LONG_PRESS_MS);
    },
    onPointerUp: () => window.clearTimeout(hold.current),
    onPointerLeave: () => window.clearTimeout(hold.current),
    onPointerCancel: () => window.clearTimeout(hold.current),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    // the click that ends a long press only plays when it switched auto mode on
    onClick: () => (!held.current || auto) && play(),
  };

  const submit = (given: string) => {
    const r = recordAnswer(mode, item, given);
    setResult({ correct: r.correct, given });
    if (r.leveledUp) {
      const added = activeChars(getState(mode).level).at(-1)!;
      setNotice(`Level up! New character: ${added} ${pretty(MORSE[added])}`);
    }
    if (r.wpmChange) setSpeedNote(`Speed ${r.wpmChange > 0 ? "up" : "down"} to ${getState(mode).wpm} WPM`);
    if (r.correct) timer.current = window.setTimeout(next, r.leveledUp || r.wpmChange ? 1800 : 600);
  };

  const press = (c: string) => {
    if (result) return;
    if (mode === "encode") {
      if (c === "/") setAnswer((a) => (a && !a.endsWith("/") ? a + "/" : a));
      else {
        void playMorse(c === "." ? "E" : "T", 15);
        setAnswer((a) => a + c);
      }
      return;
    }
    const a = answer + c;
    setAnswer(a);
    if (a.length === item.length) submit(a);
  };
  const back = () => !result && setAnswer((a) => a.slice(0, -1));
  const check = () => answer && submit(fromPattern(answer));

  const pressRef = useRef(press);
  pressRef.current = press;
  const backRef = useRef(back);
  backRef.current = back;
  const checkRef = useRef(check);
  checkRef.current = check;
  const resultRef = useRef(result);
  resultRef.current = result;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (resultRef.current) {
        if (e.key === "Enter" || e.key === " ") next();
        return;
      }
      if (e.key === "Backspace") return backRef.current();
      if (mode === "encode") {
        if (e.key === "." || e.key === "j") pressRef.current(".");
        else if (e.key === "-" || e.key === "k") pressRef.current("-");
        else if (e.key === " ") pressRef.current("/");
        else if (e.key === "Enter") checkRef.current();
        return;
      }
      const c = e.key.toUpperCase();
      if (c.length === 1 && c !== " " && activeChars(getState(mode).level).includes(c)) pressRef.current(c);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, next]);

  const acc = accuracy(state.window);
  const wrong = !!result && !result.correct;
  const cols = chars.length > 25 ? 7 : 6; // including the listen/backspace column

  return (
    <main className="page trainer">
      <header>
        <Link to="/" className="back" onClick={stopAudio}>←</Link>
        <div className="grow">
          <strong className="title">{info.title}</strong>
          <div className="sub">
            Level {state.level}/{MAX_LEVEL}
            {mode === "listen" && ` · ${wpm} WPM`}
          </div>
        </div>
        <div className="sub right">{state.window.length}/{WINDOW}<br />{state.window.length ? `${Math.round(acc * 100)}%` : "–"}</div>
      </header>
      <div className="bar" title="Reach 90% over 20 items to unlock the next character">
        <div style={{ width: `${(state.window.length / WINDOW) * 100}%` }} className={acc >= 0.9 ? "ok" : ""} />
      </div>

      <section className={`prompt ${result ? (result.correct ? "right" : "wrong") : ""}`}>
        {!started ? (
          <div className="stimulus">
            <button className="btn primary big" onClick={() => { unlockAudio(); setStarted(true); }}>
              <FaPlay aria-hidden /> Start
            </button>
          </div>
        ) : (
          <>
            <div className="stimulus">
              {mode === "decode" && <Pattern text={item} className="large" />}
              {mode === "encode" && <div className="letters">{item}</div>}
              {mode === "listen" && <FaHeadphones className="ear" aria-hidden />}
            </div>

            <div className="answer" aria-live="polite">
              {mode === "encode" ? (
                answer ? <RawPattern entered={answer} /> : <span className="muted">tap the code below</span>
              ) : (
                [...item].map((_, i) => <span key={i} className="slot">{answer[i] ?? ""}</span>)
              )}
            </div>

            {/* Every line is always rendered so that feedback never shifts the layout. */}
            <div className="feedback">
              <div className="status">
                {result?.correct && <span className="good">✓ Correct</span>}
                {wrong && <span className="bad">✗ It was <b>{item}</b></span>}
                {wrong && mode !== "encode" && (
                  <button className="btn primary next" onClick={next}>Next</button>
                )}
              </div>
              {mode !== "decode" && (
                <div className={wrong ? "" : "hidden"}>
                  <Pattern text={item} />
                </div>
              )}
              <div className="notice">{notice}</div>
              {mode === "listen" && <div className="notice">{speedNote}</div>}
            </div>
          </>
        )}
      </section>

      {started && (mode === "encode" ? (
        <div className="keys encode">
          <button className="btn key dit-key" onClick={() => press(".")}>· dit</button>
          <button className="btn key dah-key" onClick={() => press("-")}>− dah</button>
          <button className="btn" onClick={() => press("/")}>next letter</button>
          <button className="btn" onClick={back} aria-label="Backspace">⌫</button>
          {wrong ? (
            <button className="btn primary wide" onClick={next}>Next</button>
          ) : (
            <button className="btn primary wide" onClick={check} disabled={!answer || !!result}>Check</button>
          )}
        </div>
      ) : (
        <div className={`keys pad cols-${cols}`} style={{ "--cols": cols } as React.CSSProperties}>
          <div className="chars">
            {chars.map((c, i) => (
              <button key={c} className={`btn key ${i === chars.length - 1 ? "new" : ""}`} onClick={() => press(c)}>
                {c}
              </button>
            ))}
          </div>
          <div className="controls">
            <button
              className={`btn key listen ${auto || mode === "listen" ? "auto" : ""}`}
              aria-label="Listen"
              aria-pressed={mode === "decode" ? auto : undefined}
              title={mode === "decode" ? "Tap to listen, hold to toggle auto listen" : "Replay"}
              {...listenKey}
            >
              <FaPlay aria-hidden />
            </button>
            <button className="btn key backspace" onClick={back} aria-label="Backspace">⌫</button>
          </div>
        </div>
      ))}
    </main>
  );
}
