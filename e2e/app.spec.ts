import { expect, test } from "@playwright/test";
import { MORSE, answerDecode, heard, key, recordAudio, stimulus } from "./helpers";
import englishWords from "../src/words/en.json" with { type: "json" };

const seed = (page: import("@playwright/test").Page, progress: object, lang?: string) =>
  page.addInitScript(
    (stored) => {
      if (localStorage.getItem("morse:v1")) return;
      localStorage.setItem("morse:v1", JSON.stringify(stored.progress));
      if (stored.lang) localStorage.setItem("morse:lang", stored.lang);
    },
    { progress, lang },
  );

const mode = (level: number, wpm = 10) => ({
  level,
  window: [],
  chars: {},
  wpm,
  speedWindow: [],
});

test("home links to all three modes", async ({ page }) => {
  await page.goto("/");
  for (const title of ["Decode", "Encode", "Transcribe"])
    await expect(page.getByRole("link", { name: title })).toBeVisible();
  await page.getByRole("link", { name: "Encode" }).click();
  await expect(page).toHaveURL(/\/train\/encode$/);
  await expect(page.getByTestId("stimulus")).toBeVisible();
});

test("deep links work and unknown modes redirect home", async ({ page }) => {
  await page.goto("/train/listen");
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
  await page.goto("/train/nope");
  await expect(page).toHaveURL(/\/$/);
});

test("decode: a wrong answer shows the correction and does not auto-advance", async ({ page }) => {
  await page.goto("/train/decode");
  const before = await page.getByTestId("answer").boundingBox();
  const target = await answerDecode(page, false);
  await expect(page.getByTestId("feedback")).toContainText(`It was ${target}`);
  expect(await page.getByTestId("answer").boundingBox()).toEqual(before);
  await expect(page.locator("header")).toContainText("1 / 20 · 0%");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByTestId("status")).toBeEmpty();
});

test("decode: 20 correct answers unlock a new character, and progress persists", async ({
  page,
}) => {
  await page.goto("/train/decode");
  // before the first answer there is a score but no percentage
  await expect(page.locator("header")).toHaveText("Decode0 / 20");
  await expect(key(page, "R")).toHaveCount(0);
  for (let i = 0; i < 20; i++) {
    await answerDecode(page);
    if (i < 19) await expect(page.locator("header")).toContainText(`${i + 1} / 20`);
    else await expect(page.getByTestId("feedback")).toContainText("Level up! New character: R");
    await expect(page.getByTestId("status")).toBeEmpty();
  }
  await expect(key(page, "R")).toBeVisible();

  await page.reload();
  await expect(key(page, "R")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Decode" })).toContainText("Level 2/");
  await expect(page.getByRole("link", { name: "Encode" })).toContainText("Level 1/");
});

test("encode: a correct code is accepted after a pause, a wrong one waits for Check", async ({
  page,
}) => {
  await page.goto("/train/encode");
  const tap = async (pattern: string) => {
    for (const s of pattern)
      await page.getByRole("button", { name: s === "." ? "dit" : "dah" }).click();
  };
  const status = page.getByTestId("status");

  // correct: accepted on its own once the pause has passed
  const letter = (await page.getByTestId("stimulus").textContent())!;
  await tap(MORSE[letter]);
  await expect(status).toBeEmpty();
  await expect(status).toContainText("Correct");
  await expect(page.locator("header")).toContainText("1 / 20 · 100%");
  await expect(status).toBeEmpty();

  // correct: Check still works straight away
  const second = (await page.getByTestId("stimulus").textContent())!;
  await tap(MORSE[second]);
  await page.getByRole("button", { name: "Check" }).click();
  await expect(status).toContainText("Correct");
  await expect(status).toBeEmpty();

  // wrong: nothing happens after the pause, and Check shows the correction
  const third = (await page.getByTestId("stimulus").textContent())!;
  await tap(MORSE[third] + ".");
  await page.waitForTimeout(1200);
  await expect(status).toBeEmpty();
  await expect(page.locator("header")).toContainText("2 / 20");
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByTestId("feedback")).toContainText(`It was ${third}`);
});

test("encode: pausing ends a letter, backspace can undo the break, and the full word is accepted", async ({
  page,
}) => {
  await seed(page, { encode: mode(10) });
  await page.goto("/train/encode");
  const letters = (await page.getByTestId("stimulus").textContent())!;
  expect(letters).toHaveLength(2);
  const glyphs = page.getByTestId("answer").locator("[data-glyph]");
  const tap = async (pattern: string) => {
    for (const s of pattern)
      await page.getByRole("button", { name: s === "." ? "dit" : "dah" }).click();
  };

  await tap(MORSE[letters[0]]);
  await expect(glyphs).toHaveCount(2);
  // undoing the break keeps the letter open until the next symbol
  await key(page, "Backspace").click();
  await expect(glyphs).toHaveCount(1);
  await page.waitForTimeout(1200);
  await expect(glyphs).toHaveCount(1);
  await key(page, "Backspace").click();
  await tap(MORSE[letters[0]].slice(-1));
  await expect(glyphs).toHaveCount(2);

  // the last letter gets no break: the pause accepts the whole answer instead
  await tap(MORSE[letters[1]]);
  await expect(page.getByTestId("status")).toContainText("Correct");
  await expect(page.locator("header")).toContainText("1 / 20 · 100%");
});

test("encode: finished letters turn green or red, with the wrong code shown underneath", async ({
  page,
}) => {
  await seed(page, { encode: mode(10) });
  await page.goto("/train/encode");
  const letters = (await page.getByTestId("stimulus").textContent())!;
  const letter = page.getByTestId("letter");
  const tap = async (pattern: string) => {
    for (const s of pattern)
      await page.getByRole("button", { name: s === "." ? "dit" : "dah" }).click();
  };
  const answerTop = async () => (await page.getByTestId("answer").boundingBox())!.y;
  const top = await answerTop();

  // right first letter: green once the pause has ended it, nothing underneath
  await tap(MORSE[letters[0]]);
  await expect(letter.nth(0)).not.toHaveAttribute("data-state");
  await expect(letter.nth(0)).toHaveAttribute("data-state", "good");
  await expect(letter.nth(1)).not.toHaveAttribute("data-state");
  await expect(letter.nth(0).locator("[data-symbol]")).toHaveCount(0);

  // wrong last letter: red with what was keyed underneath, and still open for correction
  const wrong = MORSE[letters[1]] + "-";
  await tap(wrong);
  await expect(letter.nth(1)).toHaveAttribute("data-state", "bad");
  const shown = await letter
    .nth(1)
    .locator("[data-symbol]")
    .evaluateAll((els) => els.map((el) => (el.getAttribute("data-symbol") === "dit" ? "." : "-")));
  expect(shown.join("")).toBe(wrong);
  await expect(page.locator("header")).toHaveText("Encode0 / 20");
  // marking letters does not move anything
  expect(await answerTop()).toBe(top);

  // removing the extra symbol reopens the letter, and the pause then accepts the answer
  await key(page, "Backspace").click();
  await expect(letter.nth(1)).not.toHaveAttribute("data-state");
  await expect(page.getByTestId("status")).toContainText("Correct");
  await expect(letter.nth(1)).toHaveAttribute("data-state", "good");
});

test("encode: touching the prompt keys a dit, holding it keys a dah, swiping does nothing", async ({
  page,
}) => {
  await page.goto("/train/encode");
  const prompt = page.getByTestId("prompt");
  const symbols = page.getByTestId("answer").locator("[data-symbol]");
  const touch = async (holdMs: number, moveBy = 0) => {
    const at = (clientX: number) => [{ identifier: 1, clientX, clientY: 300 }];
    await prompt.dispatchEvent("touchstart", {
      touches: at(150),
      changedTouches: at(150),
      targetTouches: at(150),
    });
    if (moveBy)
      await prompt.dispatchEvent("touchmove", {
        touches: at(150 + moveBy),
        changedTouches: at(150 + moveBy),
        targetTouches: at(150 + moveBy),
      });
    await page.waitForTimeout(holdMs);
    await prompt.dispatchEvent("touchend", {
      touches: [],
      changedTouches: at(150 + moveBy),
      targetTouches: [],
    });
  };

  await touch(20, 60);
  await expect(symbols).toHaveCount(0);

  const letter = (await page.getByTestId("stimulus").textContent())!;
  for (const s of MORSE[letter]) await touch(s === "." ? 20 : 320);
  const keyed = await symbols.evaluateAll((els) =>
    els.map((el) => (el.getAttribute("data-symbol") === "dit" ? "." : "-")),
  );
  expect(keyed.join("")).toBe(MORSE[letter]);
  await expect(page.getByTestId("status")).toContainText("Correct");
});

test("encode: backspace sits exactly where it does on the decode keypad", async ({ page }) => {
  for (const level of [1, 12, 30, 39]) {
    await page.goto("/");
    await page.evaluate((p) => localStorage.setItem("morse:v1", JSON.stringify(p)), {
      decode: mode(level),
      encode: mode(level),
    });
    await page.goto("/train/decode");
    const decode = await key(page, "Backspace").boundingBox();
    await page.goto("/train/encode");
    expect(await key(page, "Backspace").boundingBox()).toEqual(decode);
    await expect(page.getByTestId("keypad").getByRole("button")).toHaveCount(4);
    const check = (await page.getByRole("button", { name: "Check" }).boundingBox())!;
    const pad = (await page.getByTestId("keypad").boundingBox())!;
    expect(check.x).toBeCloseTo(pad.x, 0);
    expect(check.height).toBeCloseTo(decode!.height, 0);
    expect(decode!.x - (check.x + check.width)).toBeLessThan(10);
  }
});

test("listen: the audio played is valid Morse for the item, and speed adapts", async ({ page }) => {
  await recordAudio(page);
  await seed(page, { listen: mode(12) });
  await page.goto("/train/listen");
  await page.getByRole("button", { name: "Start" }).click();

  for (let i = 0; i < 10; i++) {
    const text = await heard(page, i);
    expect(text).toMatch(/^[^?]{2,3}$/);
    for (const c of text) await key(page, c).click();
    await expect(page.getByTestId("feedback")).toContainText("Correct");
    if (i === 9) await expect(page.getByTestId("feedback")).toContainText("Speed up to 11 WPM");
    await expect(page.getByTestId("status")).toBeEmpty();
  }
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Transcribe" })).toContainText("11 WPM");
});

test("listen: replay plays the same item again", async ({ page }) => {
  await recordAudio(page);
  await page.goto("/train/listen");
  await page.getByRole("button", { name: "Start" }).click();
  const first = await heard(page, 0);
  await page.getByRole("button", { name: "Listen" }).click();
  expect(await heard(page, 1)).toBe(first);
});

test("progress page shows locked characters and can reset", async ({ page }) => {
  await seed(page, { decode: mode(5) });
  await page.goto("/progress");
  const tab = page.getByRole("tab", { name: "Decode" });
  await expect(tab).toContainText("Level 5/");
  await expect(page.locator("[data-testid=cell]:not([data-locked])")).toHaveCount(6);
  await expect(page.locator("[data-testid=cell][data-locked]")).toHaveCount(34);
  await page.getByRole("tab", { name: "Encode" }).click();
  await expect(page.locator("[data-testid=cell]:not([data-locked])")).toHaveCount(2);
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Reset progress" }).click();
  await expect(tab).toContainText("Level 1/");
});

test("keypad: square keys, with listen above backspace in the bottom-right corner", async ({
  page,
}) => {
  for (const level of [1, 5, 12, 39]) {
    await page.evaluate(() => localStorage.clear()).catch(() => {});
    await page.goto("/");
    await page.evaluate((p) => localStorage.setItem("morse:v1", JSON.stringify(p)), {
      decode: mode(level),
    });
    await page.goto("/train/decode");
    const pad = (await page.getByTestId("keypad").boundingBox())!;
    const back = (await key(page, "Backspace").boundingBox())!;
    const listen = (await key(page, "Listen").boundingBox())!;
    expect(back.width).toBeCloseTo(back.height, 0);
    expect(back.x + back.width).toBeCloseTo(pad.x + pad.width, 0);
    expect(back.y + back.height).toBeCloseTo(pad.y + pad.height, 0);
    expect(listen.x).toBeCloseTo(back.x, 0);
    expect(listen.y + listen.height).toBeLessThan(back.y);
    expect(back.y - listen.y - listen.height).toBeLessThan(12);
    await expect(page.getByTestId("keypad").getByRole("button")).toHaveCount(level + 3);
    // letters sit on the bottom rows, centred in the area left of the controls
    const keys = await page
      .getByTestId("keypad-letters")
      .getByRole("button")
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    const bottom = Math.max(...keys.map((k) => k.bottom));
    expect(bottom).toBeCloseTo(pad.y + pad.height, 0);
    const last = keys.filter((k) => Math.abs(k.bottom - bottom) < 1);
    const area = (await page.getByTestId("keypad-letters").boundingBox())!;
    const left = Math.min(...last.map((k) => k.left)) - area.x;
    const right = area.x + area.width - Math.max(...last.map((k) => k.right));
    expect(Math.abs(left - right)).toBeLessThan(1.5);
    expect(keys[0].width).toBeCloseTo(back.width, 0);
    // the first row stays at the bottom; later rows stack above it
    expect(keys[0].bottom).toBeCloseTo(bottom, 0);
    expect(keys.at(-1)!.top).toBeCloseTo(Math.min(...keys.map((k) => k.top)), 0);
  }
});

test("decode: tapping listen plays the item, holding it toggles auto listen", async ({ page }) => {
  await recordAudio(page);
  await page.goto("/train/decode");
  const listen = key(page, "Listen");
  const item = () => stimulus(page).getAttribute("aria-label");

  await listen.click();
  expect(await heard(page, 0)).toBe(await item());
  await expect(listen).toHaveAttribute("aria-pressed", "false");

  await listen.click({ delay: 700 });
  await expect(listen).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("feedback")).toContainText("Auto listen on");
  expect(await heard(page, 1)).toBe(await item());

  await answerDecode(page);
  await expect(page.getByTestId("status")).toHaveText("✓ Correct");
  await expect(page.getByTestId("status")).toBeEmpty();
  expect(await heard(page, 2)).toBe(await item());

  await page.reload();
  await expect(listen).toHaveAttribute("aria-pressed", "true");
  await listen.click({ delay: 700 });
  await expect(listen).toHaveAttribute("aria-pressed", "false");
});

test("decode: listening highlights each dit and dah in turn", async ({ page }) => {
  await seed(page, { decode: mode(12) });
  await page.goto("/train/decode");
  const pattern = stimulus(page);
  const symbols = await pattern.locator("[data-symbol]").count();
  await pattern.evaluate((el) => {
    const seen: number[] = [];
    (window as any).seenSymbols = seen;
    new MutationObserver(() => {
      const i = [...el.querySelectorAll("[data-symbol]")].findIndex(
        (s) => s.getAttribute("data-state") === "now",
      );
      if (i >= 0 && seen.at(-1) !== i) seen.push(i);
    }).observe(el, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });
  });

  await expect(pattern).not.toHaveAttribute("data-playing");
  await key(page, "Listen").click();
  await expect(pattern).toHaveAttribute("data-playing");
  await expect(pattern).not.toHaveAttribute("data-playing", {
    timeout: 15_000,
  });
  expect(await page.evaluate(() => (window as any).seenSymbols)).toEqual([
    ...Array(symbols).keys(),
  ]);
  await expect(pattern.locator("[data-state]")).toHaveCount(0);
});

test("language picker translates the app, adds national letters and is remembered", async ({
  page,
}) => {
  await page.goto("/");
  const picker = page.getByRole("group", { name: "Language" });
  await expect(picker.getByRole("button", { name: "English" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("link", { name: "Decode" })).toContainText("Level 1/39");

  await picker.getByRole("button", { name: "Norsk" }).click();
  await expect(page.getByRole("group", { name: "Språk" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "nb");
  await expect(page.getByRole("link", { name: "Dekod" })).toContainText("Nivå 1/42");

  await page.reload();
  await expect(page.getByRole("button", { name: "Norsk" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Fremgang og oversikt" }).click();
  for (const c of "ÆØÅ")
    await expect(page.getByTestId("cell").filter({ hasText: c })).toBeVisible();
  await expect(page.getByTestId("cell")).toHaveCount(43);

  await page.goto("/");
  await page.getByRole("button", { name: "Svenska" }).click();
  await page.getByRole("link", { name: "Framsteg och översikt" }).click();
  for (const c of "ÅÄÖ")
    await expect(page.getByTestId("cell").filter({ hasText: c })).toBeVisible();
  await expect(page.getByTestId("cell").filter({ hasText: "Æ" })).toHaveCount(0);
});

test("uses the browser language on first visit", async ({ browser }) => {
  const context = await browser.newContext({ locale: "sv-SE" });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Svenska" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("link", { name: "Avkoda" })).toBeVisible();
  await context.close();
});

test("decode: shows real words once enough letters are unlocked", async ({ page }) => {
  // Level 21 unlocks G: with a letter as the newest character, 80% of items are words.
  await seed(page, { decode: mode(21) });
  await page.goto("/");
  await page.getByRole("link", { name: "Decode" }).click();
  const words = new Set(englishWords);
  const seen: string[] = [];
  for (let i = 0; i < 12; i++) {
    seen.push(await answerDecode(page));
    await expect(page.locator("header")).toContainText(`${i + 1} / 20`);
    await expect(page.getByTestId("status")).toBeEmpty();
  }
  // A loose bound: the point is that words reach the screen, and 12 random draws must not flake.
  expect(seen.filter((item) => words.has(item)).length).toBeGreaterThanOrEqual(2);
});

test("norwegian: all 43 characters fit on the keypad without scrolling", async ({ page }) => {
  await seed(page, { decode: mode(42) }, "nb");
  await page.goto("/train/decode");
  await expect(page.locator("header")).toContainText("Dekod");
  await expect(page.getByTestId("keypad-letters").getByRole("button")).toHaveCount(43);
  for (const c of "ÆØÅ") await expect(key(page, c)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
  const target = await answerDecode(page);
  await expect(page.locator("header")).toContainText("1 / 20");
  expect(target.length).toBeGreaterThan(1);
});

test("header logo morphs into a back arrow on hover, except on the home page", async ({ page }) => {
  const dit = page.getByTestId("logo-dit");
  const width = () => dit.evaluate((el: SVGPathElement) => el.getBBox().width);

  await page.goto("/progress");
  expect(await width()).toBeCloseTo(10, 0);
  await dit.hover();
  await expect.poll(width).toBeCloseTo(21, 0);
  expect(await dit.evaluate((el: SVGPathElement) => el.getBBox().height)).toBeCloseTo(32, 0);
  await page.mouse.move(200, 400);
  await expect.poll(width).toBeCloseTo(10, 0);

  await dit.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("header a")).toHaveCount(0);
  await page.mouse.move(200, 400);
  await dit.hover();
  await page.waitForTimeout(400);
  expect(await width()).toBeCloseTo(10, 0);
});
