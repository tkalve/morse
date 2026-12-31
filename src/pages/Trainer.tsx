import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { FaHeadphones, FaPlay } from "react-icons/fa6";
import { useLang } from "../i18n";
import { getWords } from "../words";
import { MORSE, fromPattern, pretty } from "../morse";
import { Button } from "../components/Button";
import { Page } from "../components/Page";
import { Pattern, RawPattern } from "../components/Pattern";
import { audioAllowed, playMorse, stopAudio, unlockAudio } from "../audio";
import {
  WINDOW,
  accuracy,
  activeChars,
  getState,
  pickItem,
  recordAnswer,
  useProgress,
  type Mode,
} from "../progress";
import Dit from "../assets/dit.svg?react";
import Dah from "../assets/dah.svg?react";

import styles from "./Trainer.module.css";
import Header from "../components/Header";

const AUTO_KEY = "morse:auto";
const LONG_PRESS_MS = 500;
// Letters → Morse: a pause this long after a dit or dah ends the letter.
const LETTER_PAUSE_MS = 800;

interface Result {
  correct: boolean;
  given: string;
}

export function Trainer({ mode }: { mode: Mode }) {
  const { t } = useTranslation();
  const lang = useLang();
  const state = useProgress()[mode];
  const pick = useCallback(
    (previous?: string) =>
      pickItem(getState(mode), mode, { lang, words: getWords(lang), previous }),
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
  // set when backspace removed a letter break, so the pause does not put it straight back
  const holdBreak = useRef(false);
  const chars = activeChars(state.level, lang);

  const next = useCallback(() => {
    window.clearTimeout(timer.current);
    stopAudio();
    setItem((prev) => pick(prev));
    setAnswer("");
    setResult(null);
    setNotice("");
    setSpeedNote("");
  }, [pick]);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(hold.current);
      stopAudio();
    },
    [],
  );

  const wpm = state.wpm;
  const play = useCallback(
    () => void playMorse(item, mode === "listen" ? wpm : 12, setPlaying),
    [item, wpm, mode],
  );

  // Listen mode always plays new items; decode plays them when auto mode is on.
  // An effect event, so that a speed change mid-item does not replay it.
  const autoPlay = useEffectEvent((text: string) => {
    if (result) return;
    if (mode === "listen" || (mode === "decode" && auto && audioAllowed()))
      void playMorse(text, mode === "listen" ? wpm : 12, setPlaying);
  });
  useEffect(() => {
    if (started) autoPlay(item);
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
    if (r.wpmChange)
      setSpeedNote(
        t(r.wpmChange > 0 ? "speedUp" : "speedDown", {
          wpm: getState(mode).wpm,
        }),
      );
    if (r.correct) timer.current = window.setTimeout(next, r.leveledUp || r.wpmChange ? 1800 : 600);
  };

  const press = (c: string) => {
    if (result) return;
    if (mode === "encode") {
      if (c === "/") setAnswer((a) => (a && !a.endsWith("/") ? a + "/" : a));
      else {
        holdBreak.current = false;
        void playMorse(c === "." ? "E" : "T", 15);
        setAnswer((a) => a + c);
      }
      return;
    }
    const a = answer + c;
    setAnswer(a);
    if (a.length === item.length) submit(a);
  };
  const back = () => {
    if (result) return;
    holdBreak.current = answer.endsWith("/");
    setAnswer((a) => a.slice(0, -1));
  };

  // Letters → Morse: pausing ends the current letter while more letters are expected.
  useEffect(() => {
    if (mode !== "encode" || result || !answer || answer.endsWith("/") || holdBreak.current) return;
    if (answer.split("/").length >= item.length) return;
    const id = window.setTimeout(() => setAnswer((a) => a + "/"), LETTER_PAUSE_MS);
    return () => window.clearTimeout(id);
  }, [mode, result, answer, item]);
  const check = () => answer && submit(fromPattern(answer, lang));

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (result) {
      if (e.key === "Enter" || e.key === " ") next();
      return;
    }
    if (e.key === "Backspace") return back();
    if (mode === "encode") {
      if (e.key === "." || e.key === "j") press(".");
      else if (e.key === "-" || e.key === "k") press("-");
      else if (e.key === " ") press("/");
      else if (e.key === "Enter") check();
      return;
    }
    const c = e.key.toUpperCase();
    if (c.length === 1 && c !== " " && chars.includes(c)) press(c);
  });
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const acc = accuracy(state.window);
  const wrong = !!result && !result.correct;
  const cols = chars.length > 36 ? 8 : chars.length > 25 ? 7 : 6; // including the listen/backspace column
  const keypadClass = clsx(styles.keypad, cols === 7 && styles.cols7, cols === 8 && styles.cols8);
  const keypadStyle = { "--cols": cols } as React.CSSProperties;

  return (
    <Page className={styles.trainer}>
      <Header title={t(`modes.${mode}.title`)}>
        <div className={clsx(styles.sub, styles.score)}>
          <span>
            {state.window.length} / {WINDOW}
          </span>
          {state.window.length > 0 && <span> · {`${Math.round(acc * 100)}%`}</span>}
        </div>
      </Header>
      <div className={styles.bar} title={t("unlockHint")}>
        <div
          className={clsx(styles.barFill, acc >= 0.9 && styles.onTrack)}
          style={{ width: `${(state.window.length / WINDOW) * 100}%` }}
        />
      </div>

      <section
        className={clsx(styles.prompt, result && (result.correct ? styles.correct : styles.wrong))}
      >
        {!started ? (
          <div className={styles.stimulus}>
            <Button
              variant="primary"
              className={styles.start}
              onClick={() => {
                unlockAudio();
                setStarted(true);
              }}
            >
              <FaPlay aria-hidden /> {t("start")}
            </Button>
          </div>
        ) : (
          <>
            <div className={styles.stimulus} data-testid="stimulus">
              {mode === "decode" && (
                <Pattern
                  text={item}
                  size={item.length > 2 ? "medium" : "large"}
                  playing={playing}
                />
              )}
              {mode === "encode" && <div className={styles.letters}>{item}</div>}
              {mode === "listen" && <FaHeadphones className={styles.ear} aria-hidden />}
            </div>

            <div className={styles.answer} aria-live="polite" data-testid="answer">
              {mode === "encode" ? (
                answer ? (
                  <RawPattern entered={answer} cursor={!result} />
                ) : (
                  <span className={styles.hint}>{t("tapCode")}</span>
                )
              ) : (
                [...item].map((_, i) => (
                  <span key={i} className={styles.slot} data-testid="slot">
                    {answer[i] ?? ""}
                  </span>
                ))
              )}
            </div>

            {/* Every line is always rendered so that feedback never shifts the layout. */}
            <div className={styles.feedback} data-testid="feedback">
              <div className={styles.status} data-testid="status">
                {result?.correct && <span className={styles.good}>✓ {t("correct")}</span>}
                {wrong && (
                  <span className={styles.bad}>
                    ✗ {t("itWas")} <b>{item}</b>
                  </span>
                )}
                {wrong && mode !== "encode" && (
                  <Button variant="primary" className={styles.next} onClick={next}>
                    {t("next")}
                  </Button>
                )}
              </div>
              {mode !== "decode" && (
                <div className={clsx(!wrong && styles.hidden)}>
                  <Pattern text={item} size="small" playing={wrong ? playing : null} />
                </div>
              )}
              <div className={styles.notice}>{notice}</div>
              {mode === "listen" && <div className={styles.notice}>{speedNote}</div>}
            </div>
          </>
        )}
      </section>

      {started &&
        (mode === "encode" ? (
          <div className={styles.encodeKeys} data-testid="keypad">
            <div className={styles.paddles}>
              <Button
                className={`${styles.paddle} ${styles.dit}`}
                aria-label={t("dit")}
                onClick={() => press(".")}
              >
                <Dit aria-hidden />
              </Button>
              <Button
                className={`${styles.paddle} ${styles.dah}`}
                aria-label={t("dah")}
                onClick={() => press("-")}
              >
                <Dah aria-hidden />
              </Button>
            </div>
            <div className={keypadClass} style={keypadStyle}>
              {wrong ? (
                <Button variant="primary" className={styles.submit} onClick={next}>
                  {t("next")}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  className={styles.submit}
                  onClick={check}
                  disabled={!answer || !!result}
                >
                  {t("check")}
                </Button>
              )}
              <div className={styles.keypadControls}>
                <Button className={styles.key} onClick={back} aria-label={t("backspace")}>
                  ⌫
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className={keypadClass} style={keypadStyle} data-testid="keypad">
            <div className={styles.keypadLetters} data-testid="keypad-letters">
              {chars.map((c, i) => (
                <Button
                  key={c}
                  className={clsx(styles.key, i === chars.length - 1 && styles.newest)}
                  onClick={() => press(c)}
                >
                  {c}
                </Button>
              ))}
            </div>
            <div className={styles.keypadControls}>
              <Button
                className={clsx(
                  styles.key,
                  styles.listen,
                  (auto || mode === "listen") && styles.auto,
                )}
                aria-label={t("listen")}
                aria-pressed={mode === "decode" ? auto : undefined}
                title={mode === "decode" ? t("listenHint") : undefined}
                {...listenKey}
              >
                <FaPlay aria-hidden />
              </Button>
              <Button className={styles.key} onClick={back} aria-label={t("backspace")}>
                ⌫
              </Button>
            </div>
          </div>
        ))}
    </Page>
  );
}
