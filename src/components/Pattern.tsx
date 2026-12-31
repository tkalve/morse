import { MORSE } from "../morse";

interface Props {
  text: string;
  className?: string;
  /**
   * While the text is being played: index of the dit/dah sounding now, counted
   * across the whole text (-1 before the first one). Null when idle.
   */
  playing?: number | null;
}

export function Pattern({ text, className, playing = null }: Props) {
  let n = 0;
  return (
    <span className={`pattern ${className ?? ""} ${playing !== null ? "playing" : ""}`} aria-label={text}>
      {[...text].map((c, i) => (
        <span key={i} className="glyph">
          {[...(MORSE[c] ?? "")].map((s, j) => {
            const index = n++;
            const state = playing === null ? "" : index === playing ? "now" : index < playing ? "played" : "";
            return <span key={j} className={`${s === "." ? "dit" : "dah"} ${state}`} />;
          })}
        </span>
      ))}
    </span>
  );
}

export function RawPattern({ entered }: { entered: string }) {
  return (
    <span className="pattern">
      {entered.split("/").map((p, i) => (
        <span key={i} className="glyph">
          {[...p].map((s, j) => (
            <span key={j} className={s === "." ? "dit" : "dah"} />
          ))}
        </span>
      ))}
    </span>
  );
}
