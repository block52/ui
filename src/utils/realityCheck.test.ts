import { nextRealityCheck, playedFor, stackDollars } from "./realityCheck";

describe("reality check", () => {
    it("is due every N minutes from sitting down, and off at 0", () => {
        expect(nextRealityCheck(1_000, 60, 0)).toBe(1_000 + 3_600_000);
        expect(nextRealityCheck(1_000, 60, 2)).toBe(1_000 + 3 * 3_600_000);
        expect(nextRealityCheck(1_000, 0, 0)).toBeNull();
    });
    it("says how long in hours and minutes", () => {
        expect(playedFor(45 * 60_000)).toBe("45m");
        expect(playedFor(60 * 60_000)).toBe("1h");
        expect(playedFor(125 * 60_000 + 59_000)).toBe("2h 5m");
        expect(playedFor(-5)).toBe("0m");
    });
    it("writes stacks like the stakes", () => {
        expect(stackDollars("10000000")).toBe("$10");
        expect(stackDollars("8100000")).toBe("$8.10");
        expect(stackDollars("900000")).toBe("90c");
    });
});
