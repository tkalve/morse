import clsx from "clsx";
import { MORSE } from "../morse";
import styles from "./Pattern.module.css";

type Size = "large" | "medium" | "small" | "tiny";

interface Props {
  text: string;
  size?: Size;
  /**
   * While the text is being played: index of the dit/dah sounding now, counted
   * across the whole text (-1 before the first one). Null when idle.
   */
  playing?: number | null;
}

const Symbol = ({ symbol, state }: { symbol: string; state?: "now" | "played" }) => (
  <span
    className={clsx(styles.symbol, symbol === "." ? styles.dit : styles.dah)}
    data-symbol={symbol === "." ? "dit" : "dah"}
    data-state={state}
  />
);

export function Pattern({ text, size, playing = null }: Props) {
  let n = 0;
  return (
    <span
      className={clsx(styles.pattern, size && styles[size])}
      aria-label={text}
      data-pattern
      data-playing={playing !== null ? "" : undefined}
    >
      {[...text].map((c, i) => (
        <span key={i} className={styles.glyph}>
          {[...(MORSE[c] ?? "")].map((s, j) => {
            const index = n++;
            const state =
              playing === null
                ? undefined
                : index === playing
                  ? "now"
                  : index < playing
                    ? "played"
                    : undefined;
            return <Symbol key={j} symbol={s} state={state} />;
          })}
        </span>
      ))}
    </span>
  );
}

/**
 * A pattern as entered by the user: dots and dashes with "/" between letters.
 * The cursor marks where the next symbol goes, so a letter break is visible
 * before anything has been entered for the new letter.
 */
export function RawPattern({
  entered,
  size,
  cursor = false,
}: {
  entered: string;
  size?: Size;
  cursor?: boolean;
}) {
  const letters = entered.split("/");
  return (
    <span className={clsx(styles.pattern, size && styles[size])}>
      {letters.map((p, i) => (
        <span key={i} className={styles.glyph} data-glyph>
          {[...p].map((s, j) => (
            <Symbol key={j} symbol={s} />
          ))}
          {cursor && i === letters.length - 1 && <span className={styles.cursor} />}
        </span>
      ))}
    </span>
  );
}
