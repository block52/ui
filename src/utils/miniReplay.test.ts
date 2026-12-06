import { MINI_REPLAY_PAGE, buildMiniReplayUrl, isMiniReplay, miniReplayScale } from "./miniReplay";

describe("miniReplay", () => {
    it("builds the replay address with the mini flag", () => {
        const url = buildMiniReplayUrl("http://localhost:5173", "0xabc", 7);
        expect(url).toContain("?hand=7");
        expect(url.endsWith("&mini=1")).toBe(true);
    });
    it("knows when the page is the mini replay", () => {
        expect(isMiniReplay("?hand=7&mini=1")).toBe(true);
        expect(isMiniReplay("?hand=7")).toBe(false);
        expect(isMiniReplay("?hand=7&mini=0")).toBe(false);
        expect(isMiniReplay("")).toBe(false);
    });
    it("scales the desktop-sized page into the window", () => {
        expect(miniReplayScale(MINI_REPLAY_PAGE.width / 2)).toBe(0.5);
        expect(miniReplayScale(0)).toBe(0);
    });
});
