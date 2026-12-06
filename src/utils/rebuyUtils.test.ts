import { rebuyOffered, rebuysAllowedFrom } from "./rebuyUtils";

describe("rebuysAllowedFrom", () => {
    it("is true when reentries > 0, false when 0", () => {
        expect(rebuysAllowedFrom({ reentries: 2 })).toBe(true);
        expect(rebuysAllowedFrom({ reentries: 0 })).toBe(false);
    });

    it("is undefined (chain decides) when the field or options are absent", () => {
        expect(rebuysAllowedFrom({})).toBeUndefined();
        expect(rebuysAllowedFrom(undefined)).toBeUndefined();
        expect(rebuysAllowedFrom(null)).toBeUndefined();
    });
});

describe("rebuyOffered", () => {
    const base = { tournamentId: "0xtour", payout: "0" as string, rebuysAllowed: undefined as boolean | undefined };

    it("offers a rebuy to a busted (unpaid) finisher on a directed table", () => {
        expect(rebuyOffered(base)).toBe(true);
    });

    it("never offers a rebuy to a paid finisher", () => {
        expect(rebuyOffered({ ...base, payout: "1000000" })).toBe(false);
    });

    it("hides the rebuy on a non-directed table (no tournament id)", () => {
        expect(rebuyOffered({ ...base, tournamentId: undefined })).toBe(false);
    });

    it("hides the rebuy when the options say rebuys are off", () => {
        expect(rebuyOffered({ ...base, rebuysAllowed: false })).toBe(false);
    });

    it("offers it when rebuys are known-on, and when unknown (chain decides)", () => {
        expect(rebuyOffered({ ...base, rebuysAllowed: true })).toBe(true);
        expect(rebuyOffered({ ...base, rebuysAllowed: undefined })).toBe(true);
    });
});
