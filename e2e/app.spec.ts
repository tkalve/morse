import { expect, test } from "@playwright/test";
import { MORSE, answerDecode, heard, key, recordAudio } from "./helpers";
import englishWords from "../src/words/en.json" with { type: "json" };

const seed = (page: import("@playwright/test").Page, progress: object, lang?: string) =>
  page.addInitScript(
    ({ progress, lang }) => {
      if (localStorage.getItem("morse:v1")) return;
      localStorage.setItem("morse:v1", JSON.stringify(progress));
      if (lang) localStorage.setItem("morse:lang", lang);
    },
    { progress, lang },
  );

const mode = (level: number, wpm = 10) => ({ level, window: [], chars: {}, wpm, speedWindow: [] });

test("home links to all three modes", async ({ page }) => {
  await page.goto("/");
  for (const title of ["Morse → Letters", "Letters → Morse", "Transcribe audio"])
    await expect(page.getByRole("link", { name: title })).toBeVisible();
  await page.getByRole("link", { name: "Letters → Morse" }).click();
  await expect(page).toHaveURL(/\/train\/encode$/);
  await expect(page.locator(".letters")).toBeVisible();
});

test("deep links work and unknown modes redirect home", async ({ page }) => {
  await page.goto("/train/listen");
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
  await page.goto("/train/nope");
  await expect(page).toHaveURL(/\/$/);
});

test("decode: a wrong answer shows the correction and does not auto-advance", async ({ page }) => {
  await page.goto("/train/decode");
  const before = await page.locator(".answer").boundingBox();
  const target = await answerDecode(page, false);
  await expect(page.locator(".feedback")).toContainText(`It was ${target}`);
  expect(await page.locator(".answer").boundingBox()).toEqual(before);
  await expect(page.locator("header")).toContainText("1/20");
  await expect(page.locator("header")).toContainText("0%");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.locator(".status")).toBeEmpty();
});

test("decode: 20 correct answers unlock a new character, and progress persists", async ({ page }) => {
  await page.goto("/train/decode");
  await expect(page.locator("header")).toContainText("Level 1/");
  await expect(key(page, "R")).toHaveCount(0);
  for (let i = 0; i < 20; i++) {
    await answerDecode(page);
    if (i < 19) await expect(page.locator("header")).toContainText(`${i + 1}/20`);
    else await expect(page.locator(".feedback")).toContainText("Level up! New character: R");
    await expect(page.locator(".status")).toBeEmpty();
  }
  await expect(page.locator("header")).toContainText("Level 2/");
  await expect(key(page, "R")).toBeVisible();

  await page.reload();
  await expect(page.locator("header")).toContainText("Level 2/");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Morse → Letters" })).toContainText("Level 2/");
  await expect(page.getByRole("link", { name: "Letters → Morse" })).toContainText("Level 1/");
});

test("encode: tapping the right code is accepted, a wrong one is corrected", async ({ page }) => {
  await page.goto("/train/encode");
  const send = async (pattern: string) => {
    for (const s of pattern) await page.getByRole("button", { name: s === "." ? "dit" : "dah" }).click();
    await page.getByRole("button", { name: "Check" }).click();
  };
  const letter = (await page.locator(".letters").textContent())!;
  await send(MORSE[letter]);
  await expect(page.locator(".feedback")).toContainText("Correct");
  await expect(page.locator(".status")).toBeEmpty();

  const next = (await page.locator(".letters").textContent())!;
  await send(MORSE[next] + ".");
  await expect(page.locator(".feedback")).toContainText(`It was ${next}`);
});

test("encode: multi-letter groups use the letter separator", async ({ page }) => {
  await seed(page, { encode: mode(10) });
  await page.goto("/train/encode");
  const letters = (await page.locator(".letters").textContent())!;
  expect(letters).toHaveLength(2);
  for (const [i, c] of [...letters].entries()) {
    if (i) await page.getByRole("button", { name: "next letter" }).click();
    for (const s of MORSE[c]) await page.getByRole("button", { name: s === "." ? "dit" : "dah" }).click();
  }
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.locator(".feedback")).toContainText("Correct");
});

test("listen: the audio played is valid Morse for the item, and speed adapts", async ({ page }) => {
  await recordAudio(page);
  await seed(page, { listen: mode(12) });
  await page.goto("/train/listen");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.locator("header")).toContainText("10 WPM");

  for (let i = 0; i < 10; i++) {
    const text = await heard(page, i);
    expect(text).toMatch(/^[^?]{2,3}$/);
    for (const c of text) await key(page, c).click();
    await expect(page.locator(".feedback")).toContainText("Correct");
    if (i === 9) await expect(page.locator(".feedback")).toContainText("Speed up to 11 WPM");
    await expect(page.locator(".status")).toBeEmpty();
  }
  await expect(page.locator("header")).toContainText("11 WPM");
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
  const tab = page.getByRole("tab", { name: "Morse → Letters" });
  await expect(tab).toContainText("Level 5/");
  await expect(page.locator(".cell:not(.locked)")).toHaveCount(6);
  await expect(page.locator(".cell.locked")).toHaveCount(34);
  await page.getByRole("tab", { name: "Letters → Morse" }).click();
  await expect(page.locator(".cell:not(.locked)")).toHaveCount(2);
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Reset progress" }).click();
  await expect(tab).toContainText("Level 1/");
});

test("keypad: square keys, with listen above backspace in the bottom-right corner", async ({ page }) => {
  for (const level of [1, 5, 12, 39]) {
    await page.evaluate(() => localStorage.clear()).catch(() => {});
    await page.goto("/");
    await page.evaluate((p) => localStorage.setItem("morse:v1", JSON.stringify(p)), { decode: mode(level) });
    await page.goto("/train/decode");
    const pad = (await page.locator(".keys").boundingBox())!;
    const back = (await key(page, "Backspace").boundingBox())!;
    const listen = (await key(page, "Listen").boundingBox())!;
    expect(back.width).toBeCloseTo(back.height, 0);
    expect(back.x + back.width).toBeCloseTo(pad.x + pad.width, 0);
    expect(back.y + back.height).toBeCloseTo(pad.y + pad.height, 0);
    expect(listen.x).toBeCloseTo(back.x, 0);
    expect(listen.y + listen.height).toBeLessThan(back.y);
    expect(back.y - listen.y - listen.height).toBeLessThan(12);
    await expect(page.locator(".keys .key")).toHaveCount(level + 3);
    // letters sit on the bottom rows, centred in the area left of the controls
    const keys = await page.locator(".chars .key").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    const bottom = Math.max(...keys.map((k) => k.bottom));
    expect(bottom).toBeCloseTo(pad.y + pad.height, 0);
    const last = keys.filter((k) => Math.abs(k.bottom - bottom) < 1);
    const area = (await page.locator(".chars").boundingBox())!;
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
  const item = () => page.locator(".pattern.large").getAttribute("aria-label");

  await listen.click();
  expect(await heard(page, 0)).toBe(await item());
  await expect(listen).toHaveAttribute("aria-pressed", "false");

  await listen.click({ delay: 700 });
  await expect(listen).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".feedback")).toContainText("Auto listen on");
  expect(await heard(page, 1)).toBe(await item());

  await answerDecode(page);
  await expect(page.locator(".status")).toHaveText("✓ Correct");
  await expect(page.locator(".status")).toBeEmpty();
  expect(await heard(page, 2)).toBe(await item());

  await page.reload();
  await expect(listen).toHaveAttribute("aria-pressed", "true");
  await listen.click({ delay: 700 });
  await expect(listen).toHaveAttribute("aria-pressed", "false");
});

test("decode: listening highlights each dit and dah in turn", async ({ page }) => {
  await seed(page, { decode: mode(12) });
  await page.goto("/train/decode");
  const pattern = page.locator(".pattern.large");
  const symbols = await pattern.locator(".dit, .dah").count();
  await pattern.evaluate((el) => {
    const seen: number[] = [];
    (window as any).__seen = seen;
    new MutationObserver(() => {
      const i = [...el.querySelectorAll(".dit, .dah")].findIndex((s) => s.classList.contains("now"));
      if (i >= 0 && seen.at(-1) !== i) seen.push(i);
    }).observe(el, { subtree: true, attributes: true, attributeFilter: ["class"] });
  });

  await expect(pattern).not.toHaveClass(/playing/);
  await key(page, "Listen").click();
  await expect(pattern).toHaveClass(/playing/);
  await expect(pattern).not.toHaveClass(/playing/, { timeout: 15_000 });
  expect(await page.evaluate(() => (window as any).__seen)).toEqual([...Array(symbols).keys()]);
  await expect(pattern.locator(".now, .played")).toHaveCount(0);
});

test("language picker translates the app, adds national letters and is remembered", async ({ page }) => {
  await page.goto("/");
  const picker = page.getByRole("group", { name: "Language" });
  await expect(picker.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "Morse → Letters" })).toContainText("Level 1/39");

  await picker.getByRole("button", { name: "Norsk" }).click();
  await expect(page.getByRole("heading", { name: "Morsetrener" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "nb");
  await expect(page.getByRole("link", { name: "Morse → Bokstaver" })).toContainText("Nivå 1/42");

  await page.reload();
  await expect(page.getByRole("button", { name: "Norsk" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Fremgang og oversikt" }).click();
  for (const c of "ÆØÅ") await expect(page.locator(".cell b", { hasText: c })).toBeVisible();
  await expect(page.locator(".cell")).toHaveCount(43);

  await page.goto("/");
  await page.getByRole("button", { name: "Svenska" }).click();
  await page.getByRole("link", { name: "Framsteg och översikt" }).click();
  for (const c of "ÅÄÖ") await expect(page.locator(".cell b", { hasText: c })).toBeVisible();
  await expect(page.locator(".cell b", { hasText: "Æ" })).toHaveCount(0);
});

test("uses the browser language on first visit", async ({ browser }) => {
  const context = await browser.newContext({ locale: "sv-SE" });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Morsetränare" })).toBeVisible();
  await context.close();
});

test("decode: shows real words once enough letters are unlocked", async ({ page }) => {
  await seed(page, { decode: mode(25) });
  await page.goto("/");
  await page.getByRole("link", { name: "Morse → Letters" }).click();
  const words = new Set(englishWords);
  const seen: string[] = [];
  for (let i = 0; i < 12; i++) {
    seen.push(await answerDecode(page));
    await expect(page.locator("header")).toContainText(`${i + 1}/20`);
    await expect(page.locator(".status")).toBeEmpty();
  }
  expect(seen.filter((item) => words.has(item)).length).toBeGreaterThanOrEqual(4);
});

test("norwegian: all 43 characters fit on the keypad without scrolling", async ({ page }) => {
  await seed(page, { decode: mode(42) }, "nb");
  await page.goto("/train/decode");
  await expect(page.locator("header")).toContainText("Nivå 42/42");
  await expect(page.locator(".chars .key")).toHaveCount(43);
  for (const c of "ÆØÅ") await expect(key(page, c)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
  const target = await answerDecode(page);
  await expect(page.locator("header")).toContainText("1/20");
  expect(target.length).toBeGreaterThan(1);
});
