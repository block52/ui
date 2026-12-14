import {
    BELT_AFTER_DEALER_MS,
    BELT_MAX_TOTAL_MS,
    BELT_MOVE_MS,
    BELT_SCALE_MAX,
    BELT_SCALE_MIN,
    beltBaseScale,
    beltGap,
    beltLayout,
    beltNeedsShortPill,
    beltRideOutDelay,
    beltRoom,
    beltStops,
    dealerButtonMoved,
    type BeltTable
} from "./winnerBelt";

describe("beltBaseScale", () => {
    it("is 1 at the felt width the pill is drawn for", () => {
        expect(beltBaseScale(819)).toBe(1);
    });

    it("grows and shrinks with the felt, within limits", () => {
        expect(beltBaseScale(200)).toBe(BELT_SCALE_MIN);
        expect(beltBaseScale(5000)).toBe(BELT_SCALE_MAX);
    });
});

describe("beltLayout on the wordmark (DESKTOP)", () => {
    // Felt 819 wide (scale 1), wordmark 300x64 centred at (709.5, 550), board above it.
    const table: BeltTable = {
        felt: { left: 300, right: 1119, top: 200, bottom: 700 },
        logo: { left: 559.5, right: 859.5, top: 518, bottom: 582 },
        board: { left: 500, right: 919, top: 300, bottom: 480 },
        seats: []
    };
    const pill = { width: 360, height: 46 };

    it("centres the window on the wordmark, as wide as the pill plus the soft edges", () => {
        const layout = beltLayout("wordmark", table, pill);
        expect(layout.scale).toBe(1);
        expect(layout.edge).toBeCloseTo(8.1);
        expect(layout.width).toBeCloseTo(376.2);
        expect(layout.left).toBeCloseTo(521.4);
        expect(layout.top).toBe(495); // middle 550, window 110 tall
        expect(layout.height).toBe(110);
        expect(layout.gap).toBe(376); // one on, one off
    });

    it("never rides up into the community cards", () => {
        const layout = beltLayout("wordmark", { ...table, board: { ...table.board!, bottom: 540 } }, pill);
        // board 540 + 4 clearance + half the pill (23) = 567 middle
        expect(layout.top).toBe(567 - 55);
    });

    it("narrows and shrinks the pill to stay off a seat beside it", () => {
        const layout = beltLayout("wordmark", { ...table, seats: [{ left: 500, right: 600, top: 520, bottom: 580 }] }, pill);
        // room: 109.5 to the seat, less 6, both sides = 207
        expect(layout.width).toBe(207);
        expect(layout.scale).toBeCloseTo((207 - 16.2) / 360);
    });
});

describe("beltLayout on the 52 mark (PHONE)", () => {
    // PHONE 375x812: felt 60..315, the mark below the board, seats either side lower down.
    const table: BeltTable = {
        felt: { left: 60, right: 315, top: 196, bottom: 572 },
        logo: { left: 137.5, right: 237.5, top: 440, bottom: 540 },
        board: { left: 80, right: 295, top: 300, bottom: 400 },
        seats: [
            { left: 22, right: 84, top: 460, bottom: 514 },
            { left: 291, right: 353, top: 460, bottom: 514 }
        ]
    };
    const pill = { width: 300, height: 46 };

    it("rides alone in the lane between the board and the mark, across the felt", () => {
        const layout = beltLayout("mark", table, pill);
        expect(layout.scale).toBe(0.75);
        expect(layout.width).toBe(243);
        expect(layout.left).toBe(66);
        expect(layout.top).toBe(420 - 41.25); // lane middle 420, window 82.5 tall
        expect(layout.edge).toBe(7);
        // Half the window, less the part of the scaled-down pill that no longer fills its box.
        expect(layout.gap).toBe(84);
    });

    it("keeps the pill shorter than its lane", () => {
        const layout = beltLayout("mark", { ...table, board: { ...table.board!, bottom: 410 } }, pill);
        expect(layout.scale).toBeCloseTo((30 - 4) / 46);
    });

    it("starts the lane 48px above the mark when no board is on screen", () => {
        const layout = beltLayout("mark", { ...table, board: null }, pill);
        expect(layout.top + layout.height / 2).toBe(440 - 24);
    });

    it("drops the hand name only when the pill would be too small to read", () => {
        expect(beltNeedsShortPill("mark", table, pill)).toBe(false);
        expect(beltNeedsShortPill("mark", table, { width: 500, height: 46 })).toBe(true);
        expect(beltNeedsShortPill("wordmark", table, { width: 500, height: 46 })).toBe(false);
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
        expect(dealerButtonMoved(3, 4)).toBe(true);
    });

    it("is false while it is still on the same seat, or on none", () => {
        expect(dealerButtonMoved(3, 3)).toBe(false);
        expect(dealerButtonMoved(3, null)).toBe(false);
    });

    it("counts the button turning up when there was none at the start", () => {
        expect(dealerButtonMoved(null, 1)).toBe(true);
        expect(dealerButtonMoved(null, null)).toBe(false);
    });
});

describe("beltRideOutDelay", () => {
    it("waits a beat after the dealer button lands", () => {
        expect(beltRideOutDelay(5000)).toBe(BELT_AFTER_DEALER_MS);
    });

    it("never rides out before the pill has finished riding in", () => {
        expect(beltRideOutDelay(0)).toBe(BELT_MOVE_MS);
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
