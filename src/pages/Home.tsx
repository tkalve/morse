import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LANGUAGES, setLanguage, useLang } from "../i18n";
import { MODES } from "../modes";
import { accuracy, maxLevel, useProgress } from "../progress";

export function Home() {
  const { t } = useTranslation();
  const lang = useLang();
  const progress = useProgress();
  const max = maxLevel(lang);
  return (
    <main className="page">
      <h1 className="logo">
        <span className="dit" />
        <span className="dah" />
        {t("title")}
      </h1>
      <div className="langs" role="group" aria-label={t("language")}>
        {LANGUAGES.map(({ code, label }) => (
          <button
            key={code}
            className="btn lang"
            lang={code}
            aria-pressed={code === lang}
            onClick={() => setLanguage(code)}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="muted">{t("intro")}</p>
      <div className="stack">
        {MODES.map((mode) => {
          const s = progress[mode];
          return (
            <Link key={mode} to="/train/$mode" params={{ mode }} className="card">
              <strong>{t(`modes.${mode}.title`)}</strong>
              <span className="muted">{t(`modes.${mode}.blurb`)}</span>
              <span className="meta">
                {t("level", { level: Math.min(s.level, max), max })}
                {mode === "listen" && ` · ${t("wpm", { wpm: s.wpm })}`}
                {s.window.length > 0 && ` · ${t("recent", { percent: Math.round(accuracy(s.window) * 100) })}`}
              </span>
            </Link>
          );
        })}
        <Link to="/progress" className="card ghost">
          <strong>{t("progressTitle")}</strong>
        </Link>
      </div>
    </main>
  );
}
