import type { Mode } from "./progress";

export const MODES: { mode: Mode; title: string; blurb: string }[] = [
  { mode: "decode", title: "Morse → Letters", blurb: "See dots and dashes, pick the character" },
  { mode: "encode", title: "Letters → Morse", blurb: "See a character, tap out its code" },
  { mode: "listen", title: "Transcribe audio", blurb: "Listen and write down what you hear" },
];
