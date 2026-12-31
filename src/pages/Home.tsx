import { Link } from "@tanstack/react-router";
import Header from "../components/Header";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { Button } from "../components/Button";
import { Page } from "../components/Page";
import { LANGUAGES, setLanguage, useLang } from "../i18n";
import { MODES } from "../modes";
import { accuracy, maxLevel, useProgress } from "../progress";
import styles from "./Home.module.css";

const TITLES = [
  "Dit, dah, voilà!",
  "May the morse be with you",
  "Dit, dah, done.",
  "Speak fluent beep.",
  "No dahs given.",
];

// Picked when the app loads, so it stays the same while navigating around.
const title = TITLES[Math.floor(Math.random() * TITLES.length)];

export function Home() {
  const { t } = useTranslation();
  const lang = useLang();
  const progress = useProgress();
  const max = maxLevel(lang);

  return (
    <Page>
      <Header title={title} home />

      <fieldset className={styles.languages} aria-label={t("language")}>
        {LANGUAGES.map(({ code, label }) => (
          <Button
            key={code}
            className={styles.language}
            lang={code}
            aria-pressed={code === lang}
            onClick={() => setLanguage(code)}
          >
            {label}
          </Button>
        ))}
      </fieldset>
      <p className={styles.intro}>{t("intro")}</p>
      <div className={styles.modes}>
        {MODES.map((mode) => {
          const s = progress[mode];
          return (
            <Link key={mode} to="/train/$mode" params={{ mode }} className={styles.card}>
              <strong className={styles.title}>{t(`modes.${mode}.title`)}</strong>
              <span className={styles.blurb}>{t(`modes.${mode}.blurb`)}</span>
              <span className={styles.meta}>
                {t("level", { level: Math.min(s.level, max), max })}
                {mode === "listen" && ` · ${t("wpm", { wpm: s.wpm })}`}
                {s.window.length > 0 &&
                  ` · ${t("recent", { percent: Math.round(accuracy(s.window) * 100) })}`}
              </span>
            </Link>
          );
        })}
        <Link to="/progress" className={clsx(styles.card, styles.ghost)}>
          <strong className={styles.title}>{t("progressTitle")}</strong>
        </Link>
      </div>
    </Page>
  );
}
