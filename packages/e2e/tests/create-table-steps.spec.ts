import { test, expect, type Page } from "./fixtures.js";

/**
 * Create table, one question at a time (ui#1039). Each answer is a pill or a
 * bubble that moves straight on; the card ends on a summary. Covers what the
 * old form's tests covered: the three game types, the betting limits (ui#883),
 * the Tournament start and late registration (ui#823, poker-vm#2731), the blind
 * structures with their level preview (ui#860, ui#905) and the antes (ui#891).
 * Saves screenshots of the card for the PR.
 */
const SHOTS = process.env.SHOTS_DIR ?? new URL("../../../screenshots/", import.meta.url).pathname;

async function openCard(page: Page) {
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.addInitScript(() => localStorage.setItem("seen_upcoming_sng_modal", "true"));
  await page.goto("/");
  await page.getByPlaceholder("Search by table name or ID...").fill("no-such-table");
  await page.getByRole("button", { name: "Create table" }).click();
  const card = page.getByTestId("create-table-card");
  await expect(card).toBeVisible();
  return card;
}

const pick = (card: ReturnType<Page["getByTestId"]>, name: string | RegExp) => card.getByRole("button", { name }).first().click();

test("cash: every answer is a pill or a bubble, ending on a summary", async ({ page }) => {
  const card = await openCard(page);
  await expect(card.locator("[data-step]")).toHaveAttribute("data-step", "type");
  // Sit & Go is still the default.
  await expect(card.getByTestId("create-type-sit-and-go")).toHaveAttribute("aria-pressed", "true");

  await card.getByTestId("create-type-cash").click();
  await pick(card, /^Texas Hold'em/);
  await pick(card, /^No-Limit/);
  await expect(card.locator("[data-step]")).toHaveAttribute("data-step", "stakes");
  await pick(card, /^\$1 \/ \$2$/);

  // Seats are bubbles 2–9, nothing to type; a cash table always deals at two, so there is no minimum to pick.
  await expect(card.locator("[data-step]")).toHaveAttribute("data-step", "maxPlayers");
  await expect(card.getByRole("heading")).toHaveText("Choose the seats");
  await expect(card.locator("input")).toHaveCount(0);
  await card.getByTestId("bubble-6").click();
  await expect(card.locator("[data-step]")).toHaveAttribute("data-step", "buyIn");
  await pick(card, /^Deep\b/);
  await card.getByTestId("create-skip-name").click();

  const summary = card.getByTestId("create-summary");
  await expect(summary).toContainText("No-Limit Hold'em · $1 / $2");
  await expect(summary.locator("dl > div").first()).toHaveText(/Seats\s*6$/);
  await expect(summary).toContainText("$80 – $400 (40–200 BB)");
  await card.screenshot({ path: `${SHOTS}create-steps-cash-summary.png` });

  // ↶ goes back one step. Nothing along the top repeats the answers; the summary is the overview.
  await card.getByTestId("create-back").click();
  await expect(card.locator("[data-step]")).toHaveAttribute("data-step", "name");
  await card.getByTestId("create-back").click();
  await expect(card.locator("[data-step]")).toHaveAttribute("data-step", "buyIn");
});

test("limits: Fixed-Limit is offered for Hold'em, not for Omaha", async ({ page }) => {
  const card = await openCard(page);
  await card.getByTestId("create-type-cash").click();
  await pick(card, /^Texas Hold'em/);
  await expect(card.locator("[data-step] button")).toHaveText(["No-Limit", "Pot-Limit", "Fixed-Limit"]);
  await card.screenshot({ path: `${SHOTS}create-steps-limits.png` });

  await card.getByTestId("create-back").click();
  await pick(card, /^Omaha/);
  await expect(card.locator("[data-step] button")).toHaveText(["No-Limit", "Pot-Limit"]);
  // Omaha starts on pot-limit.
  await expect(card.getByRole("button", { name: "Pot-Limit", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("tournament: a start time, a minimum and late registration", async ({ page }) => {
  const card = await openCard(page);
  await card.getByTestId("create-type-tournament").click();
  await pick(card, /^Texas Hold'em/);
  await pick(card, /^No-Limit/);
  await card.getByTestId("bubble-9").click();

  await expect(card.locator("[data-step]")).toHaveAttribute("data-step", "start");
  const next = card.getByTestId("create-continue");
  await expect(next).toBeDisabled();
  const d = new Date(Date.now() + 86_400_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  await card.getByLabel("Start time").fill(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T19:30`);
  await card.getByTestId("bubble-4").click();
  await expect(card.getByRole("button", { name: "Off", exact: true })).toHaveAttribute("aria-pressed", "true"); // off by default
  await pick(card, /^3 levels/);
  await card.screenshot({ path: `${SHOTS}create-steps-tournament-start.png` });
  await next.click();

  await pick(card, /^\$20$/);
  await pick(card, /^1,500/);
  await pick(card, /^Turbo/);
  await card.getByTestId("ante-off").click();
  await card.getByTestId("create-skip-name").click();
  const summary = card.getByTestId("create-summary");
  await expect(summary).toContainText("Tournament · No-Limit Hold'em");
  await expect(summary).toContainText("(needs 4)");
  await expect(summary).toContainText("Open for the first 3 blind levels");
  await card.screenshot({ path: `${SHOTS}create-steps-tournament-summary.png` });
});

test("blinds: structures, opening blinds and the level preview", async ({ page }) => {
  const card = await openCard(page);
  await card.getByTestId("create-type-sit-and-go").click();
  await pick(card, /^Texas Hold'em/);
  await pick(card, /^No-Limit/);
  await card.getByTestId("bubble-6").click();
  await pick(card, /^\$10$/);
  await pick(card, /^1,500/);

  // The ladder (the default, ui#905) asks the opening blinds and the level time.
  await expect(card.locator("[data-step]")).toHaveAttribute("data-step", "structure");
  await expect(card.getByRole("button", { name: /^Ladder/ })).toHaveAttribute("aria-pressed", "true");
  await card.screenshot({ path: `${SHOTS}create-steps-structure.png` });
  await pick(card, /^Doubling/);
  await pick(card, /^25 \/ 50/);
  await pick(card, /^10 min/);

  // The antes step previews the levels: doubling from 25/50.
  const rows = page.getByTestId("blind-preview").locator("tbody tr");
  await expect(rows.nth(0)).toContainText("25 / 50");
  await expect(rows.nth(1)).toContainText("50 / 100");

  // A preset asks nothing more about blinds.
  const back = card.getByTestId("create-back");
  for (let i = 0; i < 3; i++) await back.click(); // antes → level time → opening blinds → structure
  await expect(card.locator("[data-step]")).toHaveAttribute("data-step", "structure");
  await pick(card, /^Turbo/);
  await expect(card.locator("[data-step]")).toHaveAttribute("data-step", "antes");
  await expect(rows.nth(4)).toContainText("400 / 800");

  // Custom: the text form, previewed and validated as you type.
  await back.click();
  await pick(card, /^Custom/);
  const custom = page.getByTestId("blind-custom");
  await custom.fill("BLINDS mine {\n  duration: 20m\n  ante: bb\n  levels {\n    0: 100/200\n    1: 150/300\n    2: 200/400\n  }\n}");
  await expect(rows.nth(1)).toContainText("150 / 300");
  await card.screenshot({ path: `${SHOTS}create-steps-custom.png` });
  await custom.fill("BLINDS mine { start: 25/60 duration: 5m progression: double }");
  await expect(page.getByTestId("blind-structure-error")).toContainText("big blind = 2 × small blind");
  await expect(card.getByTestId("create-continue")).toBeDisabled();
});

test("antes: a big blind ante from level 4, the start level changed with bubbles", async ({ page }) => {
  const card = await openCard(page);
  await card.getByTestId("create-type-sit-and-go").click();
  await pick(card, /^Texas Hold'em/);
  await pick(card, /^No-Limit/);
  await card.getByTestId("bubble-6").click();
  await pick(card, /^\$10$/);
  await pick(card, /^1,500/);
  await pick(card, /^Ladder/);
  await pick(card, /^10 \/ 20/);
  await pick(card, /^10 min/);

  await expect(card.getByTestId("ante-on")).toHaveAttribute("aria-pressed", "true");
  await expect(card.getByTestId("bubble-4")).toHaveAttribute("aria-pressed", "true");
  // The engine plays a big blind ante: one big blind, posted by the big blind for the table. No size to pick.
  await expect(card.getByTestId("ante-on")).toContainText("Big blind ante");
  await expect(card.locator("[data-testid^='ante-percent']")).toHaveCount(0);
  const rows = page.getByTestId("blind-preview").locator("tbody tr");
  await expect(rows.nth(2).locator("td").nth(2)).toHaveText("—");
  await expect(rows.nth(3).locator("td").nth(2)).toHaveText("80");

  await card.getByTestId("bubble-2").click();
  await expect(rows.nth(1).locator("td").nth(2)).toHaveText("40");
  await card.screenshot({ path: `${SHOTS}create-steps-antes.png` });

  await card.getByTestId("create-continue").click();
  await expect(card.locator("[data-step]")).toHaveAttribute("data-step", "name");
  await card.getByTestId("create-skip-name").click();
  await expect(card.getByTestId("create-summary")).toContainText("Big blind ante from level 2");
});
