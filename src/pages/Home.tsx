import { Link } from "@tanstack/react-router";
import { MODES } from "../modes";
import { MAX_LEVEL, accuracy, useProgress } from "../progress";

export function Home() {
  const progress = useProgress();
  return (
    <main className="page">
      <h1 className="logo">
        <span className="dit" />
        <span className="dah" />
        Morse trainer
      </h1>
      <p className="muted">
        Starts with two characters and adds one each time you reach 90% accuracy. Audio speeds up as you improve.
      </p>
      <div className="stack">
        {MODES.map(({ mode, title, blurb }) => {
          const s = progress[mode];
          return (
            <Link key={mode} to="/train/$mode" params={{ mode }} className="card">
              <strong>{title}</strong>
              <span className="muted">{blurb}</span>
              <span className="meta">
                Level {s.level}/{MAX_LEVEL}
                {mode === "listen" && ` · ${s.wpm} WPM`}
                {s.window.length > 0 && ` · ${Math.round(accuracy(s.window) * 100)}% recent`}
              </span>
            </Link>
          );
        })}
        <Link to="/progress" className="card ghost">
          <strong>Progress &amp; reference</strong>
        </Link>
      </div>
    </main>
  );
}
