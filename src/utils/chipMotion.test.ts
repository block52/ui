import { NonPlayerActionType, PlayerActionType } from "@block52/poker-vm-sdk";
import { anteRest, antesFor, blindHold, chipChange, hasAnte, screenScale, slideStart, towardCentre, ANTE_FLIGHT_MS, ANTE_LAND_MS, BLIND_GAP_MS, SLIDE_DISTANCE_PX } from "./chipMotion";

describe("chipChange", () => {
    it("slides chips in when a bet appears or grows", () => {
        expect(chipChange("0", "20000")).toBe("slideIn");
        expect(chipChange(undefined, "20000")).toBe("slideIn");
        expect(chipChange("20000", "60000")).toBe("slideIn");
    });

    it("sweeps the bet to the pot when it's cleared", () => {
        expect(chipChange("60000", "0")).toBe("sweep");
        expect(chipChange("60000", undefined)).toBe("sweep");
    });

    it("does nothing when the bet is unchanged or was never there", () => {
        expect(chipChange("20000", "20000")).toBeNull();
        expect(chipChange("0", "0")).toBeNull();
        expect(chipChange("not a number", "0")).toBeNull();
    });
});

describe("slideStart", () => {
    it("starts a step towards the seat on that edge", () => {
        expect(slideStart("bottom")).toEqual({ x: 0, y: SLIDE_DISTANCE_PX });
        expect(slideStart("top")).toEqual({ x: 0, y: -SLIDE_DISTANCE_PX });
        expect(slideStart("left", 10)).toEqual({ x: -10, y: 0 });
        expect(slideStart("right", 10)).toEqual({ x: 10, y: 0 });
    });
});

describe("towardCentre", () => {
    it("is the move from the chip's centre to the felt's centre", () => {
        expect(towardCentre({ left: 100, top: 300, width: 20, height: 20 }, { left: 0, top: 0, width: 600, height: 400 })).toEqual({ dx: 190, dy: -110 });
    });
});

describe("antesFor", () => {
    it("picks this seat's antes and ignores other actions and seats", () => {
        const actions = [
            { seat: 2, action: NonPlayerActionType.ANTE, amount: "1000" },
            { seat: 3, action: NonPlayerActionType.ANTE, amount: "1000" },
            { seat: 2, action: PlayerActionType.BIG_BLIND, amount: "20000" },
            { seat: 2, action: NonPlayerActionType.ANTE, amount: "0" }
        ];
        expect(antesFor(2, actions)).toEqual(["1000"]);
    });
});

describe("anteRest", () => {
    it("waits on the bet spot when the seat has no blind there", () => {
        expect(anteRest("bottom", false)).toEqual({ x: 0, y: 0 });
    });

    it("waits beside a blind, along the rail", () => {
        expect(anteRest("bottom", true, 60)).toEqual({ x: -60, y: 0 });
        expect(anteRest("top", true, 60)).toEqual({ x: -60, y: 0 });
        expect(anteRest("left", true, 60)).toEqual({ x: 0, y: -36 });
        expect(anteRest("right", true, 60)).toEqual({ x: 0, y: -36 });
    });
});

describe("screenScale", () => {
    it("is the on-screen width over the element's own", () => {
        expect(screenScale(87.6, 100)).toBeCloseTo(0.876);
    });

    it("is 1 when it can't be told", () => {
        expect(screenScale(50, 0)).toBe(1);
        expect(screenScale(0, 50)).toBe(1);
        expect(screenScale(1000, 10)).toBe(1);
    });
});

describe("ante timing", () => {
    it("lands in the pot before the move ends, inside a second and a quarter", () => {
        expect(ANTE_LAND_MS).toBeLessThan(ANTE_FLIGHT_MS);
        expect(ANTE_FLIGHT_MS).toBeLessThanOrEqual(1250);
    });
});

describe("hasAnte", () => {
    it("spots a posted ante among a commit's actions", () => {
        expect(hasAnte([{ action: PlayerActionType.BIG_BLIND, amount: "100" }, { action: NonPlayerActionType.ANTE, amount: "25" }])).toBe(true);
        expect(hasAnte([{ action: PlayerActionType.BIG_BLIND, amount: "100" }])).toBe(false);
        expect(hasAnte([{ action: NonPlayerActionType.ANTE, amount: "0" }])).toBe(false);
    });
});

describe("blindHold (antes go first, Dan 12-08)", () => {
    const sb = { seat: 6, action: PlayerActionType.SMALL_BLIND, amount: "50" };
    const bb = { seat: 1, action: PlayerActionType.BIG_BLIND, amount: "100" };
    const antes = [1, 2, 3, 4, 5, 6].map(seat => ({ seat, action: NonPlayerActionType.ANTE, amount: "25" }));
    const base = { anteExpected: true, round: "ante", antesAt: null as number | null, now: 1000 };

    it("keeps the small blind back while the antes are still to come", () => {
        expect(blindHold({ ...base, seat: 6, actions: [sb] })).toEqual({ held: true, releaseAt: null });
    });

    it("doesn't hold anything on a table without antes", () => {
        expect(blindHold({ ...base, anteExpected: false, seat: 6, actions: [sb] }).held).toBe(false);
    });

    it("lets the small blind out when the antes land, then the big blind just after", () => {
        const actions = [sb, antes[0], bb, ...antes.slice(1)];
        const sbHold = blindHold({ ...base, seat: 6, actions, antesAt: 1000, now: 1000 });
        const bbHold = blindHold({ ...base, seat: 1, actions, antesAt: 1000, now: 1000 });
        expect(sbHold).toEqual({ held: true, releaseAt: 1000 + ANTE_LAND_MS });
        expect(bbHold).toEqual({ held: true, releaseAt: 1000 + ANTE_LAND_MS + BLIND_GAP_MS });
        expect(blindHold({ ...base, seat: 6, actions, antesAt: 1000, now: 1000 + ANTE_LAND_MS }).held).toBe(false);
        expect(blindHold({ ...base, seat: 1, actions, antesAt: 1000, now: 1000 + ANTE_LAND_MS + 10 }).held).toBe(true);
    });

    it("shows the blinds as they are when the table didn't see the antes arrive", () => {
        expect(blindHold({ ...base, seat: 6, actions: [sb, bb, ...antes], antesAt: null }).held).toBe(false);
    });

    it("never holds a seat that posted no blind", () => {
        expect(blindHold({ ...base, seat: 3, actions: [sb, bb, ...antes], antesAt: 1000 }).held).toBe(false);
    });
});
