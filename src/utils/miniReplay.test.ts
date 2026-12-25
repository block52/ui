import { MINI_REPLAY_CROP, buildMiniReplayUrl, isMiniReplay, miniReplayFrame, nextReplaySpeed, logoCentre, markMiniReplayDocument, winnerBannerAllowed } from "./miniReplay";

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
    it("cycles the fast-motion speed and wraps to the slowest", () => {
        expect(nextReplaySpeed(1)).toBe(2);
        expect(nextReplaySpeed(2)).toBe(4);
        expect(nextReplaySpeed(4)).toBe(0.5);
        expect(nextReplaySpeed(3)).toBe(0.5);
    });
    it("puts the controls in the middle of the felt logo", () => {
        expect(logoCentre({ left: 465, top: 500, width: 270, height: 58 })).toEqual({ x: 600, y: 529 });
    });
    it("has no spot when the logo isn't drawn", () => {
        expect(logoCentre(undefined)).toBeNull();
        expect(logoCentre({ left: 0, top: 0, width: 0, height: 0 })).toBeNull();
    });
});

describe("markMiniReplayDocument", () => {
    afterEach(() => {
        delete document.documentElement.dataset.miniReplay;
    });

    it("marks the page before render when it is the mini replay", () => {
        markMiniReplayDocument(document, "?hand=4&mini=1");
        expect(document.documentElement.dataset.miniReplay).toBe("1");
    });

    it("leaves a normal page alone", () => {
        markMiniReplayDocument(document, "?hand=4");
        expect(document.documentElement.dataset.miniReplay).toBeUndefined();
    });
});

describe("winnerBannerAllowed", () => {
    it("always rolls at a live table", () => {
        expect(winnerBannerAllowed(false, 0, 0)).toBe(true);
    });

    it("waits in a replay until the steps load and playback reaches the last step", () => {
        expect(winnerBannerAllowed(true, 0, 0)).toBe(false);
        expect(winnerBannerAllowed(true, 15, 0)).toBe(false);
        expect(winnerBannerAllowed(true, 15, 13)).toBe(false);
        expect(winnerBannerAllowed(true, 15, 14)).toBe(true);
    });
});
