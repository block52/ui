import { DEFAULT_PREFERRED_SEAT, nearestPosition, parsePreferredSeat, spotPoint, storePreferredSeat, tableRotation } from "./preferredSeat";

describe("parsePreferredSeat", () => {
    it("reads a saved spot", () => {
        expect(parsePreferredSeat("3", null)).toBe(3);
        expect(parsePreferredSeat("0", "false")).toBe(0);
    });
    it("reads off as no turning", () => {
        expect(parsePreferredSeat("off", null)).toBeNull();
    });
    it("falls back to the old 6 o'clock switch when nothing is saved", () => {
        expect(parsePreferredSeat(null, null)).toBe(DEFAULT_PREFERRED_SEAT);
        expect(parsePreferredSeat(null, "true")).toBe(0);
        expect(parsePreferredSeat(null, "false")).toBeNull();
    });
    it("ignores junk", () => {
        expect(parsePreferredSeat("9", null)).toBe(0);
        expect(parsePreferredSeat("1.5", "false")).toBeNull();
        expect(parsePreferredSeat("nope", null)).toBe(0);
    });
    it("round-trips through storage", () => {
        expect(parsePreferredSeat(storePreferredSeat(5), null)).toBe(5);
        expect(parsePreferredSeat(storePreferredSeat(null), "true")).toBeNull();
    });
});

describe("nearestPosition", () => {
    it("is exact on a 9-max", () => {
        for (let s = 0; s < 9; s++) expect(nearestPosition(s, 9)).toBe(s);
    });
    it("maps 9-max spots onto a 6-max", () => {
        expect(nearestPosition(0, 6)).toBe(0); // 6 o'clock
        expect(nearestPosition(2, 6)).toBe(1); // 80deg -> lower-left (60deg)
        expect(nearestPosition(4, 6)).toBe(3); // 160deg -> top (180deg)
        expect(nearestPosition(5, 6)).toBe(3); // 200deg -> top
        expect(nearestPosition(8, 6)).toBe(5); // 320deg -> lower-right (300deg)
    });
    it("maps onto heads-up: bottom half to the bottom, top half to the top", () => {
        expect(nearestPosition(1, 2)).toBe(0);
        expect(nearestPosition(4, 2)).toBe(1);
        expect(nearestPosition(6, 2)).toBe(1);
        expect(nearestPosition(8, 2)).toBe(0);
    });
});

describe("tableRotation", () => {
    it("puts my seat at 6 o'clock", () => {
        // 9-max, I'm in seat 4: position 0 must show seat 4.
        const start = tableRotation(0, 4, 9);
        expect(((0 - start + 9) % 9) + 1).toBe(4);
    });
    it("puts my seat at any picked spot", () => {
        for (let spot = 0; spot < 9; spot++) {
            for (let seat = 1; seat <= 9; seat++) {
                const start = tableRotation(spot, seat, 9);
                expect(((spot - start + 9) % 9) + 1).toBe(seat);
            }
        }
    });
    it("uses the nearest place on smaller tables", () => {
        const start = tableRotation(4, 2, 6); // top on a 6-max is position 3
        expect(((3 - start + 6) % 6) + 1).toBe(2);
    });
    it("doesn't turn with no preference or when not seated", () => {
        expect(tableRotation(null, 5, 9)).toBe(0);
        expect(tableRotation(3, 0, 9)).toBe(0);
        expect(tableRotation(3, 2, 0)).toBe(0);
    });
});

describe("spotPoint", () => {
    it("draws 6 o'clock at the bottom centre and goes clockwise up the left", () => {
        expect(spotPoint(0)).toEqual({ x: 0.5, y: 1 });
        expect(spotPoint(2).x).toBeLessThan(0.1);
        const top = spotPoint(4.5);
        expect(top.y).toBeCloseTo(0, 5);
    });
});
