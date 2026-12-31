import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { KOCH } from "../morse";
import { MODES } from "../modes";
import { Pattern } from "../components/Pattern";
import { MAX_LEVEL, charAccuracy, resetProgress, useProgress, type Mode } from "../progress";

const ALPHABETICAL = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?/"];

export function ProgressPage() {
  const progress = useProgress();
  const [mode, setMode] = useState<Mode>("decode");
  const s = progress[mode];
  return (
    <main className="page">
      <Link to="/" className="back">← Back</Link>
      <h1>Progress &amp; reference</h1>
      <div className="tabs" role="tablist">
        {MODES.map((m) => (
          <button
            key={m.mode}
            role="tab"
            aria-selected={m.mode === mode}
            className="btn tab"
            onClick={() => setMode(m.mode)}
          >
            <strong>{m.title}</strong>
            <span>
              Level {progress[m.mode].level}/{MAX_LEVEL}
              {m.mode === "listen" && ` · ${progress[m.mode].wpm} WPM`}
            </span>
          </button>
        ))}
      </div>
      <p className="muted legend">
        Border shows your accuracy, from <span className="bad">red</span> to{" "}
        <span className="good">green</span>. Greyed letters are not unlocked yet.
      </p>
      <div className="chargrid">
        {ALPHABETICAL.map((c) => {
          const locked = KOCH.indexOf(c) > s.level;
          const acc = locked ? undefined : charAccuracy(s.chars[c]);
          return (
            <div
              key={c}
              className={`cell ${locked ? "locked" : ""}`}
              style={acc === undefined ? undefined : { borderColor: `hsl(${Math.round(acc * 120)} 70% 50%)` }}
            >
              <b>{c}</b>
              <Pattern text={c} />
              {!locked && <small>{acc === undefined ? "new" : `${Math.round(acc * 100)}%`}</small>}
            </div>
          );
        })}
      </div>
      <button
        className="btn danger"
        onClick={() => confirm("Reset all progress?") && resetProgress()}
      >
        Reset progress
      </button>
    </main>
  );
}
