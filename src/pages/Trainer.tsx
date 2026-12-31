import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { FaHeadphones, FaPlay } from "react-icons/fa6";
import { MORSE, fromPattern, pretty } from "../morse";
import { MODES } from "../modes";
import { Pattern, RawPattern } from "../components/Pattern";
import { playMorse, stopAudio, unlockAudio } from "../audio";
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
  const timer = useRef<number>(undefined);
  const info = MODES.find((m) => m.mode === mode)!;
  const chars = activeChars(state.level);

  const next = useCallback(() => {
    window.clearTimeout(timer.current);
    setItem((prev) => pickItem(getState(mode), mode, Math.random, prev));
    setAnswer("");
    setResult(null);
  }, [mode]);

  useEffect(() => () => {
    window.clearTimeout(timer.current);
    stopAudio();
  }, []);

  const wpm = state.wpm;
  const play = useCallback(() => void playMorse(item, wpm), [item, wpm]);

  useEffect(() => {
    if (mode === "listen" && started && !result) play();
    // only replay when the item changes, not when speed changes mid-item
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, started]);

  const submit = (given: string) => {
    const r = recordAnswer(mode, item, given);
    setResult({ correct: r.correct, given });
    const msgs: string[] = [];
    if (r.leveledUp) {
      const c = getState(mode).level;
      const added = activeChars(c).at(-1)!;
      msgs.push(`Level up! New character: ${added} ${pretty(MORSE[added])}`);
    }
    if (r.wpmChange) msgs.push(`Speed ${r.wpmChange > 0 ? "up" : "down"} to ${getState(mode).wpm} WPM`);
    setNotice(msgs.join(" · "));
    if (r.correct) timer.current = window.setTimeout(next, msgs.length ? 1800 : 600);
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
        {mode === "listen" && !started ? (
          <button className="btn primary big" onClick={() => { unlockAudio(); setStarted(true); }}>
            ▶ Start
          </button>
        ) : (
          <>
            {mode === "decode" && (
              <>
                <Pattern text={item} className="large" />
                <button className="link listen" onClick={() => void playMorse(item, 12)}><FaPlay aria-hidden /> Listen</button>
              </>
            )}
            {mode === "encode" && <div className="letters">{item}</div>}
            {mode === "listen" && (
              <button className="btn primary big" onClick={play}><FaHeadphones aria-hidden /> Replay</button>
            )}

            <div className="answer" aria-live="polite">
              {mode === "encode" ? (
                answer ? <RawPattern entered={answer} /> : <span className="muted">tap the code below</span>
              ) : (
                [...item].map((_, i) => <span key={i} className="slot">{answer[i] ?? ""}</span>)
              )}
            </div>

            {result && (
              <div className="feedback">
                {result.correct ? (
                  <span className="good">✓ Correct</span>
                ) : (
                  <>
                    <span className="bad">✗ It was <b>{item}</b></span>
                    <Pattern text={item} />
                    {mode !== "encode" && result.given && <span className="muted">You said {result.given}</span>}
                    {mode === "encode" && <span className="muted">You sent {result.given || "?"}</span>}
                    <button className="btn primary" onClick={next} autoFocus>Next</button>
                  </>
                )}
                {notice && <span className="notice">{notice}</span>}
              </div>
            )}
          </>
        )}
      </section>

      {started && (mode === "encode" ? (
        <div className="keys encode">
          <button className="btn key dit-key" onClick={() => press(".")}>· dit</button>
          <button className="btn key dah-key" onClick={() => press("-")}>− dah</button>
          <button className="btn" onClick={() => press("/")}>next letter</button>
          <button className="btn" onClick={back} aria-label="Backspace">⌫</button>
          <button className="btn primary wide" onClick={check} disabled={!answer || !!result}>Check</button>
        </div>
      ) : (
        <div className="keys pad">
          {chars.map((c, i) => (
            <button key={c} className={`btn key ${i === chars.length - 1 ? "new" : ""}`} onClick={() => press(c)}>
              {c}
            </button>
          ))}
          <button className="btn key backspace" onClick={back} aria-label="Backspace">⌫</button>
        </div>
      ))}
    </main>
  );
}
