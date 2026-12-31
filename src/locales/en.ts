export const en = {
  intro:
    "Starts with two characters and adds one each time you reach 90% accuracy. Audio speeds up as you improve.",
  language: "Language",
  modes: {
    decode: { title: "Decode", blurb: "See dots and dashes, pick the character" },
    encode: { title: "Encode", blurb: "See a character, tap out its code" },
    listen: { title: "Transcribe", blurb: "Listen and write down what you hear" },
  },
  level: "Level {{level}}/{{max}}",
  wpm: "{{wpm}} WPM",
  recent: "{{percent}}% recent",
  progressTitle: "Progress & reference",
  back: "Back",
  legend:
    "The border colour shows your accuracy, from red to green. Greyed letters are not unlocked yet.",
  new: "new",
  reset: "Reset progress",
  resetConfirm: "Reset all progress?",
  unlockHint: "Reach 90% over 20 items to unlock the next character",
  start: "Start",
  tapCode: "tap the code below",
  correct: "Correct",
  itWas: "It was",
  next: "Next",
  check: "Check",
  dit: "dit",
  dah: "dah",
  listen: "Listen",
  listenHint: "Tap to listen, hold to toggle auto listen",
  backspace: "Backspace",
  levelUp: "Level up! New character: {{char}}",
  speedUp: "Speed up to {{wpm}} WPM",
  speedDown: "Speed down to {{wpm}} WPM",
  autoOn: "Auto listen on",
  autoOff: "Auto listen off",
};

export type Translation = typeof en;
