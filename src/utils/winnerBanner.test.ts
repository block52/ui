import { winnerBannerLane, winnerBannerFeltLane, winnerBannerRollDistance, winnerBannerText, winnerBannerTop } from "./winnerBanner";

describe("winnerBannerText", () => {
    it("returns null when there are no winners", () => {
        expect(winnerBannerText(null)).toBeNull();
        expect(winnerBannerText(undefined)).toBeNull();
        expect(winnerBannerText([])).toBeNull();
    });

    it("single showdown winner shows the engine's hand description as-is", () => {
        expect(
            winnerBannerText([
                { seat: 3, formattedAmount: "12.50", description: "Full House, 8s over 7s", handName: "Full House, 8s over 7s", winType: "showdown" }
            ])
        ).toBe("Seat 3 wins the $12.50 pot with Full House, 8s over 7s");
    });

    it("falls back to the hand name when there is no description", () => {
        expect(winnerBannerText([{ seat: 1, formattedAmount: "1.00", handName: "Four 4s", winType: "showdown" }])).toBe(
            "Seat 1 wins the $1.00 pot with Four 4s"
        );
    });

    it("single uncontested winner omits the hand", () => {
        expect(winnerBannerText([{ seat: 5, formattedAmount: "4.00", handName: "Pair of 9s", winType: "uncontested" }])).toBe(
            "Seat 5 wins the $4.00 pot"
        );
    });

    it("keeps chip amounts as chips in tournaments", () => {
        expect(winnerBannerText([{ seat: 1, formattedAmount: "1,240 chips", winType: "showdown" }])).toBe(
            "Seat 1 wins 1,240 chips"
        );
    });

    it("split pot lists every winner and amount", () => {
        expect(
            winnerBannerText([
                { seat: 3, formattedAmount: "6.25" },
                { seat: 5, formattedAmount: "6.25" }
            ])
        ).toBe("Split pot — Seat 3 $6.25 · Seat 5 $6.25");
    });
});

describe("winnerBannerTop", () => {
    it("sits just under the info bar, whatever its height", () => {
        expect(winnerBannerTop(100)).toBe(108); // desktop: one-line header
        expect(winnerBannerTop(185.4)).toBe(193); // narrow window: header wraps
    });

    it("falls back to a fixed offset when there is no info bar", () => {
        expect(winnerBannerTop(null)).toBe(108);
        expect(winnerBannerTop(undefined)).toBe(108);
    });
});

describe("winnerBannerRollDistance", () => {
    it("covers the window, the pill and a margin at each end", () => {
        expect(winnerBannerRollDistance(640, 452)).toBe(640 + 452 + 12);
    });

    it("rounds to whole pixels", () => {
        expect(winnerBannerRollDistance(640.4, 452.3)).toBe(1105);
    });
});

describe("winnerBannerLane", () => {
    it("centres the track in the strip between the top bar and the top seat", () => {
        // Strip 48..117 (69px): the 48px track sits 10px down, its pill clear of both.
        expect(winnerBannerLane({ headerBottom: 48, topSeatTop: 117, toolsLeft: null, viewportWidth: 1440 })).toEqual({ top: 59, left: 270, width: 900 });
    });

    it("stops short of the tool buttons, staying centred", () => {
        // Tools start at 955 on a 1231px window: the track ends 12px before them.
        expect(winnerBannerLane({ headerBottom: 48, topSeatTop: 117, toolsLeft: 955, viewportWidth: 1231 })).toEqual({ top: 59, left: 288, width: 655 });
    });

    it("keeps the default width when the tools are further right", () => {
        expect(winnerBannerLane({ headerBottom: 48, topSeatTop: 140, toolsLeft: 1400, viewportWidth: 1440 })?.width).toBe(900);
    });

    it("gives up when the strip is too thin for the pill", () => {
        expect(winnerBannerLane({ headerBottom: 80, topSeatTop: 110, toolsLeft: null, viewportWidth: 1440 })).toBeNull();
        expect(winnerBannerLane({ headerBottom: 80, topSeatTop: Number.NaN, toolsLeft: null, viewportWidth: 1440 })).toBeNull();
    });
});

describe("winnerBannerFeltLane", () => {
    it("centres the track in the gap between the top spot and the pot, inside the felt", () => {
        expect(winnerBannerFeltLane({ above: 243, below: 334, feltLeft: 205, feltRight: 1026 })).toEqual({ top: 265, left: 238, width: 755 });
    });
    it("still fits a tight gap with the top player's bet out", () => {
        const lane = winnerBannerFeltLane({ above: 278, below: 334, feltLeft: 205, feltRight: 1026 });
        expect(lane?.top).toBe(282);
    });
    it("is null when the gap is too short for the pill", () => {
        expect(winnerBannerFeltLane({ above: 300, below: 340, feltLeft: 205, feltRight: 1026 })).toBeNull();
    });
    it("is null without a felt", () => {
        expect(winnerBannerFeltLane({ above: 100, below: 300, feltLeft: 400, feltRight: 400 })).toBeNull();
    });
});
