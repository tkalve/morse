import { expect, test } from "@playwright/test";
import { MORSE, answerDecode, heard, key, recordAudio } from "./helpers";

const seed = (page: import("@playwright/test").Page, progress: object) =>
  page.addInitScript((p) => {
    if (!localStorage.getItem("morse:v1")) localStorage.setItem("morse:v1", JSON.stringify(p));
  }, progress);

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
  const target = await answerDecode(page, false);
  await expect(page.locator(".feedback")).toContainText(`It was ${target}`);
  await expect(page.locator("header")).toContainText("1/20");
  await expect(page.locator("header")).toContainText("0%");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.locator(".feedback")).toHaveCount(0);
});

test("decode: 20 correct answers unlock a new character, and progress persists", async ({ page }) => {
  await page.goto("/train/decode");
  await expect(page.locator("header")).toContainText("Level 1/");
  await expect(key(page, "R")).toHaveCount(0);
  for (let i = 0; i < 20; i++) {
    await answerDecode(page);
    await expect(page.locator(".feedback")).toContainText(i < 19 ? "Correct" : "Level up! New character: R");
    await expect(page.locator(".feedback")).toHaveCount(0);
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
  await expect(page.locator(".feedback")).toHaveCount(0);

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
    expect(text).toMatch(/^[^?]{3}$/);
    for (const c of text) await key(page, c).click();
    await expect(page.locator(".feedback")).toContainText("Correct");
    if (i === 9) await expect(page.locator(".feedback")).toContainText("Speed up to 11 WPM");
    await expect(page.locator(".feedback")).toHaveCount(0);
  }
  await expect(page.locator("header")).toContainText("11 WPM");
});

test("listen: replay plays the same item again", async ({ page }) => {
  await recordAudio(page);
  await page.goto("/train/listen");
  await page.getByRole("button", { name: "Start" }).click();
  const first = await heard(page, 0);
  await page.getByRole("button", { name: "Replay" }).click();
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
