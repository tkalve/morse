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
    expect(text).toMatch(/^[^?]{3}$/);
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
