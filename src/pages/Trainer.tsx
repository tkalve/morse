import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { FaHeadphones, FaPlay } from "react-icons/fa6";
import { useLang } from "../i18n";
import { getWords } from "../words";
import { MORSE, fromPattern, pretty } from "../morse";
import { Pattern, RawPattern } from "../components/Pattern";
import { audioAllowed, playMorse, stopAudio, unlockAudio } from "../audio";
import {
  maxLevel,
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
  const { t } = useTranslation();
  const lang = useLang();
  const state = useProgress()[mode];
  const pick = useCallback(
    (previous?: string) => pickItem(getState(mode), mode, { lang, words: getWords(lang), previous }),
    [mode, lang],
  );
  const [item, setItem] = useState(() => pick());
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
  const [playing, setPlaying] = useState<number | null>(null);
  const hold = useRef<number>(undefined);
  const held = useRef(false);
  const timer = useRef<number>(undefined);
  const chars = activeChars(state.level, lang);
  const max = maxLevel(lang);

  const next = useCallback(() => {
    window.clearTimeout(timer.current);
    stopAudio();
    setItem((prev) => pick(prev));
    setAnswer("");
    setResult(null);
    setNotice("");
    setSpeedNote("");
  }, [pick]);

  useEffect(() => () => {
    window.clearTimeout(timer.current);
    window.clearTimeout(hold.current);
    stopAudio();
  }, []);

  const wpm = state.wpm;
  const play = useCallback(
    () => void playMorse(item, mode === "listen" ? wpm : 12, setPlaying),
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
        setNotice(t(on ? "autoOn" : "autoOff"));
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
    const r = recordAnswer(mode, item, given, lang);
    setResult({ correct: r.correct, given });
    if (r.leveledUp) {
      const added = activeChars(getState(mode).level, lang).at(-1)!;
      setNotice(t("levelUp", { char: `${added} ${pretty(MORSE[added])}` }));
    }
    if (r.wpmChange) setSpeedNote(t(r.wpmChange > 0 ? "speedUp" : "speedDown", { wpm: getState(mode).wpm }));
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
  const check = () => answer && submit(fromPattern(answer, lang));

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
      if (c.length === 1 && c !== " " && activeChars(getState(mode).level, lang).includes(c)) pressRef.current(c);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, lang, next]);

  const acc = accuracy(state.window);
  const wrong = !!result && !result.correct;
  const cols = chars.length > 36 ? 8 : chars.length > 25 ? 7 : 6; // including the listen/backspace column

  return (
    <main className="page trainer">
      <header>
        <Link to="/" className="back" onClick={stopAudio}>←</Link>
        <div className="grow">
          <strong className="title">{t(`modes.${mode}.title`)}</strong>
          <div className="sub">
            {t("level", { level: Math.min(state.level, max), max })}
            {mode === "listen" && ` · ${t("wpm", { wpm })}`}
          </div>
        </div>
        <div className="sub right">{state.window.length}/{WINDOW}<br />{state.window.length ? `${Math.round(acc * 100)}%` : "–"}</div>
      </header>
      <div className="bar" title={t("unlockHint")}>
        <div style={{ width: `${(state.window.length / WINDOW) * 100}%` }} className={acc >= 0.9 ? "ok" : ""} />
      </div>

      <section className={`prompt ${result ? (result.correct ? "right" : "wrong") : ""}`}>
        {!started ? (
          <div className="stimulus">
            <button className="btn primary big" onClick={() => { unlockAudio(); setStarted(true); }}>
              <FaPlay aria-hidden /> {t("start")}
            </button>
          </div>
        ) : (
          <>
            <div className="stimulus">
              {mode === "decode" && <Pattern text={item} className={item.length > 2 ? "large medium" : "large"} playing={playing} />}
              {mode === "encode" && <div className="letters">{item}</div>}
              {mode === "listen" && <FaHeadphones className="ear" aria-hidden />}
            </div>

            <div className="answer" aria-live="polite">
              {mode === "encode" ? (
                answer ? <RawPattern entered={answer} /> : <span className="muted">{t("tapCode")}</span>
              ) : (
                [...item].map((_, i) => <span key={i} className="slot">{answer[i] ?? ""}</span>)
              )}
            </div>

            {/* Every line is always rendered so that feedback never shifts the layout. */}
            <div className="feedback">
              <div className="status">
                {result?.correct && <span className="good">✓ {t("correct")}</span>}
                {wrong && <span className="bad">✗ {t("itWas")} <b>{item}</b></span>}
                {wrong && mode !== "encode" && (
                  <button className="btn primary next" onClick={next}>{t("next")}</button>
                )}
              </div>
              {mode !== "decode" && (
                <div className={wrong ? "" : "hidden"}>
                  <Pattern text={item} playing={wrong ? playing : null} />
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
          <button className="btn key dit-key" onClick={() => press(".")}>· {t("dit")}</button>
          <button className="btn key dah-key" onClick={() => press("-")}>− {t("dah")}</button>
          <button className="btn" onClick={() => press("/")}>{t("nextLetter")}</button>
          <button className="btn" onClick={back} aria-label={t("backspace")}>⌫</button>
          {wrong ? (
            <button className="btn primary wide" onClick={next}>{t("next")}</button>
          ) : (
            <button className="btn primary wide" onClick={check} disabled={!answer || !!result}>{t("check")}</button>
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
              aria-label={t("listen")}
              aria-pressed={mode === "decode" ? auto : undefined}
              title={mode === "decode" ? t("listenHint") : undefined}
              {...listenKey}
            >
              <FaPlay aria-hidden />
            </button>
            <button className="btn key backspace" onClick={back} aria-label={t("backspace")}>⌫</button>
          </div>
        </div>
      ))}
    </main>
  );
}
