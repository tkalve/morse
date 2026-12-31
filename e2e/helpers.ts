import type { Page } from "@playwright/test";
import { MORSE, reverse } from "../src/morse";

const REVERSE = reverse("en");

export { MORSE };

export const key = (page: Page, c: string) =>
  page.locator(".keys").getByRole("button", { name: c, exact: true });

/** Answer the current decode item, correctly or not. */
export async function answerDecode(page: Page, correct = true) {
  const target = (await page.locator(".pattern.large").getAttribute("aria-label"))!;
  if (correct) {
    for (const c of target) await key(page, c).click();
  } else {
    const keys = await page.locator(".keys .key").allTextContents();
    const wrong = keys.find((k) => k !== target[0] && k !== "⌫")!;
    for (const _ of target) await key(page, wrong).click();
  }
  return target;
}

/** Record every tone the app schedules so tests can read the audio back. */
export async function recordAudio(page: Page) {
  await page.addInitScript(() => {
    const plays: number[][] = [];
    (window as any).__plays = plays;
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      plays.push([]);
      return create.call(this);
    };
    const ramp = AudioParam.prototype.linearRampToValueAtTime;
    AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
      plays.at(-1)?.push(time);
      return ramp.call(this, value, time);
    };
  });
}

/** Wait for playback number `n` (0-based) and decode its scheduled tones back to text. */
export async function heard(page: Page, n: number, charWpm = 18) {
  await page.waitForFunction((n) => (window as any).__plays.length > n, n);
  const times: number[] = await page.evaluate((n) => (window as any).__plays[n], n);
  const unit = 1.2 / charWpm;
  let text = "";
  let pattern = "";
  // each tone contributes a ramp-up end time and a ramp-down end time
  for (let i = 0; i < times.length; i += 2) {
    const len = times[i + 1] - times[i];
    if (i > 0 && times[i] - times[i - 1] > 2 * unit) {
      text += REVERSE[pattern] ?? "?";
      pattern = "";
    }
    pattern += len < 2 * unit ? "." : "-";
  }
  return text + (REVERSE[pattern] ?? "?");
}
