import type { Translation } from "./en";

export const nb: Translation = {
  intro:
    "Starter med to tegn og legger til ett nytt hver gang du når 90 % treffsikkerhet. Lyden går raskere etter hvert som du blir bedre.",
  language: "Språk",
  modes: {
    decode: { title: "Dekod", blurb: "Se prikker og streker, velg riktig tegn" },
    encode: { title: "Enkod", blurb: "Se et tegn, tast inn koden" },
    listen: { title: "Transkriber", blurb: "Lytt og skriv ned det du hører" },
  },
  level: "Nivå {{level}}/{{max}}",
  wpm: "{{wpm}} WPM",
  recent: "{{percent}} % nylig",
  progressTitle: "Fremgang og oversikt",
  back: "Tilbake",
  legend:
    "Kantfargen viser treffsikkerheten din, fra rødt til grønt. Grå bokstaver er ikke låst opp ennå.",
  new: "ny",
  reset: "Nullstill fremgang",
  resetConfirm: "Nullstille all fremgang?",
  unlockHint: "Nå 90 % over 20 oppgaver for å låse opp neste tegn",
  start: "Start",
  tapCode: "tast koden nedenfor",
  correct: "Riktig",
  itWas: "Det var",
  next: "Neste",
  check: "Sjekk",
  dit: "prikk",
  dah: "strek",
  listen: "Lytt",
  listenHint: "Trykk for å lytte, hold inne for automatisk avspilling",
  backspace: "Slett",
  levelUp: "Nytt nivå! Nytt tegn: {{char}}",
  speedUp: "Farten økes til {{wpm}} WPM",
  speedDown: "Farten senkes til {{wpm}} WPM",
  autoOn: "Automatisk avspilling på",
  autoOff: "Automatisk avspilling av",
};
