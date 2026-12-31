import type { Translation } from "./en";

export const sv: Translation = {
  intro:
    "Börjar med två tecken och lägger till ett nytt varje gång du når 90 % träffsäkerhet. Ljudet går snabbare i takt med att du blir bättre.",
  language: "Språk",
  modes: {
    decode: { title: "Avkoda", blurb: "Se punkter och streck, välj rätt tecken" },
    encode: { title: "Koda", blurb: "Se ett tecken, knacka in koden" },
    listen: { title: "Transkribera", blurb: "Lyssna och skriv ner det du hör" },
  },
  level: "Nivå {{level}}/{{max}}",
  wpm: "{{wpm}} WPM",
  recent: "{{percent}} % senaste",
  progressTitle: "Framsteg och översikt",
  back: "Tillbaka",
  legend:
    "Kantfärgen visar din träffsäkerhet, från rött till grönt. Grå bokstäver är inte upplåsta än.",
  new: "ny",
  reset: "Nollställ framsteg",
  resetConfirm: "Nollställa alla framsteg?",
  unlockHint: "Nå 90 % över 20 uppgifter för att låsa upp nästa tecken",
  start: "Starta",
  tapCode: "knacka in koden nedan",
  correct: "Rätt",
  itWas: "Det var",
  next: "Nästa",
  check: "Kontrollera",
  dit: "punkt",
  dah: "streck",
  listen: "Lyssna",
  listenHint: "Tryck för att lyssna, håll in för automatisk uppspelning",
  backspace: "Radera",
  levelUp: "Ny nivå! Nytt tecken: {{char}}",
  speedUp: "Farten ökar till {{wpm}} WPM",
  speedDown: "Farten sänks till {{wpm}} WPM",
  autoOn: "Automatisk uppspelning på",
  autoOff: "Automatisk uppspelning av",
};
