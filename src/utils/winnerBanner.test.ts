import { winnerBannerParts, winnerBannerRollDistance, winnerBannerText, winnerBannerTop } from "./winnerBanner";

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

describe("winnerBannerParts (conveyor belt pill)", () => {
    it("splits a single winner into seat, amount and hand", () => {
        expect(winnerBannerParts([{ seat: 6, formattedAmount: "950 chips", handName: "Two Pair", description: "Two Pair, Kings and 9s", winType: "showdown" }])).toEqual({
            who: "Seat 6",
            amount: "wins 950 chips",
            hand: "Two Pair"
        });
    });

    it("shows cash with a dollar sign and no hand when uncontested", () => {
        expect(winnerBannerParts([{ seat: 2, formattedAmount: "12.50", handName: "Pair", winType: "uncontested" }])).toEqual({ who: "Seat 2", amount: "wins $12.50", hand: null });
    });

    it("is null for a split pot, so the one-line text is used", () => {
        expect(
            winnerBannerParts([
                { seat: 1, formattedAmount: "5" },
                { seat: 2, formattedAmount: "5" }
            ])
        ).toBeNull();
        expect(winnerBannerParts([])).toBeNull();
    });

    it("is null when one player scoops side pots too", () => {
        expect(
            winnerBannerParts([
                {
                    seat: 4,
                    formattedAmount: "30",
                    pots: [
                        { pot: 0, formattedAmount: "20" },
                        { pot: 1, formattedAmount: "10" }
                    ]
                }
            ])
        ).toBeNull();
    });
});
