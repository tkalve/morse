import { MORSE } from "../morse";

export function Pattern({ text, className }: { text: string; className?: string }) {
  return (
    <span className={`pattern ${className ?? ""}`} aria-label={text}>
      {[...text].map((c, i) => (
        <span key={i} className="glyph">
          {[...(MORSE[c] ?? "")].map((s, j) => (
            <span key={j} className={s === "." ? "dit" : "dah"} />
          ))}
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
