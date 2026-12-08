import { BELT_MAX_TOTAL_MS, BELT_MOVE_MS, beltGap, beltRoom, dealerButtonMoved, beltStops, winnerBannerLane, winnerBannerFeltLane, winnerBannerParts, winnerBannerRollDistance, winnerBannerText, winnerBannerTop } from "./winnerBanner";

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

describe("beltStops", () => {
    it("puts each item's centre in the middle of the window", () => {
        expect(beltStops(600, [135, 600, 1065])).toEqual([165, -300, -765]);
    });

    it("runs at most ride in + 8s hold + ride out when no new hand comes", () => {
        expect(BELT_MOVE_MS).toBe(1100);
        expect(BELT_MAX_TOTAL_MS).toBe(10200);
    });
});

describe("beltGap", () => {
    it("keeps one item on and one off: the next comes in just as the last goes", () => {
        // Window 0..400: when the wordmark's right edge is at 0, the pill's front edge is at 400.
        expect(beltGap(400)).toBe(400);
    });

    it("leaves nothing of the wordmark showing while the pill is stopped in the middle", () => {
        const width = 400, pill = 360;
        const pillLeft = width / 2 - pill / 2;
        expect(pillLeft - beltGap(width)).toBeLessThanOrEqual(0);
        expect(pillLeft + pill + beltGap(width)).toBeGreaterThanOrEqual(width);
    });
});

describe("dealerButtonMoved", () => {
    it("is true once the button is on a different seat", () => {
        expect(dealerButtonMoved("seat3", "seat4")).toBe(true);
    });

    it("is false while it is still on the same seat, or between seats", () => {
        expect(dealerButtonMoved("seat3", "seat3")).toBe(false);
        expect(dealerButtonMoved("seat3", null)).toBe(false);
    });

    it("counts the button turning up when there was none at the start", () => {
        expect(dealerButtonMoved(null, "seat1")).toBe(true);
        expect(dealerButtonMoved(null, null)).toBe(false);
    });
});

describe("beltRoom", () => {
    const felt = { left: 60, right: 315, top: 196, bottom: 572 };
    // PHONE 375x812: seats 2 and 6 sit level with the logo, either side of it.
    const seats = [
        { left: 22, right: 84, top: 460, bottom: 514 },
        { left: 291, right: 353, top: 460, bottom: 514 },
        { left: 156, right: 219, top: 206, bottom: 260 } // the top seat: not level with the belt
    ];

    it("fits between the seats beside the belt, less a margin each side", () => {
        // centre 187.5: 103.5 to seat 2, 103.5 to seat 6, less 6 each side.
        expect(beltRoom(187.5, 433, 515, felt, seats)).toBe(195);
    });

    it("keeps to the felt when no seat is level with the belt", () => {
        expect(beltRoom(187.5, 300, 340, felt, seats)).toBe(243);
    });

    it("stays centred: the nearer side sets the width", () => {
        expect(beltRoom(200, 433, 515, felt, seats)).toBe(170);
    });
});
