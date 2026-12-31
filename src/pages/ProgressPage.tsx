import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useLang } from "../i18n";
import { alphabetical, charOrder } from "../morse";
import { MODES } from "../modes";
import { Pattern } from "../components/Pattern";
import { charAccuracy, maxLevel, resetProgress, useProgress, type Mode } from "../progress";

export function ProgressPage() {
  const { t } = useTranslation();
  const lang = useLang();
  const progress = useProgress();
  const [mode, setMode] = useState<Mode>("decode");
  const s = progress[mode];
  const max = maxLevel(lang);
  const order = charOrder(lang);
  return (
    <main className="page">
      <Link to="/" className="back">← {t("back")}</Link>
      <h1>{t("progressTitle")}</h1>
      <div className="tabs" role="tablist">
        {MODES.map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={m === mode}
            className="btn tab"
            onClick={() => setMode(m)}
          >
            <strong>{t(`modes.${m}.title`)}</strong>
            <span>
              {t("level", { level: Math.min(progress[m].level, max), max })}
              {m === "listen" && ` · ${t("wpm", { wpm: progress[m].wpm })}`}
            </span>
          </button>
        ))}
      </div>
      <p className="muted legend">{t("legend")}</p>
      <div className="chargrid">
        {alphabetical(lang).map((c) => {
          const locked = order.indexOf(c) > s.level;
          const acc = locked ? undefined : charAccuracy(s.chars[c]);
          return (
            <div
              key={c}
              className={`cell ${locked ? "locked" : ""}`}
              style={acc === undefined ? undefined : { borderColor: `hsl(${Math.round(acc * 120)} 70% 50%)` }}
            >
              <b>{c}</b>
              <Pattern text={c} />
              {!locked && <small>{acc === undefined ? t("new") : `${Math.round(acc * 100)}%`}</small>}
            </div>
          );
        })}
      </div>
      <button
        className="btn danger"
        onClick={() => confirm(t("resetConfirm")) && resetProgress()}
      >
        {t("reset")}
      </button>
    </main>
  );
}
