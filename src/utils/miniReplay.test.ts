import { MINI_REPLAY_CROP, buildMiniReplayUrl, isMiniReplay, miniReplayFrame } from "./miniReplay";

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
    it("fits the cropped page into the window", () => {
        const frame = miniReplayFrame(MINI_REPLAY_CROP.width / 2);
        expect(frame.scale).toBe(0.5);
        expect(frame.height).toBe(MINI_REPLAY_CROP.height / 2);
        expect(frame.transform).toBe(`translate(${-MINI_REPLAY_CROP.x / 2}px, ${-MINI_REPLAY_CROP.y / 2}px) scale(0.5)`);
    });
    it("collapses to nothing for a zero width", () => {
        expect(miniReplayFrame(0)).toEqual({ scale: 0, height: 0, transform: "translate(0px, 0px) scale(0)" });
    });
});
