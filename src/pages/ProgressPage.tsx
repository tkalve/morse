import { useState } from "react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { Button } from "../components/Button";
import { Page } from "../components/Page";
import { Pattern } from "../components/Pattern";
import { useLang } from "../i18n";
import { alphabetical, charOrder } from "../morse";
import { MODES } from "../modes";
import { charAccuracy, maxLevel, resetProgress, useProgress, type Mode } from "../progress";
import styles from "./ProgressPage.module.css";
import Header from "../components/Header";

export function ProgressPage() {
  const { t } = useTranslation();
  const lang = useLang();
  const progress = useProgress();
  const [mode, setMode] = useState<Mode>("decode");
  const s = progress[mode];
  const max = maxLevel(lang);
  const order = charOrder(lang);
  return (
    <Page>
      <Header title={t("progressTitle")} />

      <div className={styles.tabs} role="tablist">
        {MODES.map((m) => (
          <Button
            key={m}
            role="tab"
            aria-selected={m === mode}
            className={styles.tab}
            onClick={() => setMode(m)}
          >
            <strong>{t(`modes.${m}.title`)}</strong>
            <span>
              {t("level", { level: Math.min(progress[m].level, max), max })}
              {m === "listen" && ` · ${t("wpm", { wpm: progress[m].wpm })}`}
            </span>
          </Button>
        ))}
      </div>
      <p className={styles.legend}>{t("legend")}</p>
      <div className={styles.grid}>
        {alphabetical(lang).map((c) => {
          const locked = order.indexOf(c) > s.level;
          const acc = locked ? undefined : charAccuracy(s.chars[c]);
          return (
            <div
              key={c}
              className={clsx(styles.cell, locked && styles.locked)}
              style={
                acc === undefined
                  ? undefined
                  : { borderColor: `hsl(${Math.round(acc * 120)} 70% 50%)` }
              }
              data-testid="cell"
              data-locked={locked ? "" : undefined}
            >
              <b className={styles.character}>{c}</b>
              <Pattern text={c} size="tiny" />
              {!locked && (
                <small className={styles.accuracy}>
                  {acc === undefined ? t("new") : `${Math.round(acc * 100)}%`}
                </small>
              )}
            </div>
          );
        })}
      </div>
      <Button
        variant="danger"
        className={styles.reset}
        onClick={() => confirm(t("resetConfirm")) && resetProgress()}
      >
        {t("reset")}
      </Button>
    </Page>
  );
}
