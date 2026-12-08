import { BOARD_CARD_PITCH_PX, FLOP_DONE_MS, FLOP_FIRST_FLIP_MS, FLOP_FLIP_GAP_MS, SINGLE_FLIP_AT_MS, dealerDealStyle } from "./dealerDeal";

describe("dealerDealStyle", () => {
    it("piles the flop on the first card's spot", () => {
        expect(dealerDealStyle(0).fromX).toBe(-0);
        expect(dealerDealStyle(1).fromX).toBe(-BOARD_CARD_PITCH_PX);
        expect(dealerDealStyle(2).fromX).toBe(-2 * BOARD_CARD_PITCH_PX);
    });
    it("turns the flop over from the third card back to the first", () => {
        expect(dealerDealStyle(2).flipAtMs).toBe(FLOP_FIRST_FLIP_MS);
        expect(dealerDealStyle(1).flipAtMs).toBe(FLOP_FIRST_FLIP_MS + FLOP_FLIP_GAP_MS);
        expect(dealerDealStyle(0).flipAtMs).toBe(FLOP_FIRST_FLIP_MS + 2 * FLOP_FLIP_GAP_MS);
        expect(dealerDealStyle(0).kind).toBe("flop");
    });
    it("drops the turn and the river on their own spot, then turns them", () => {
        for (const slot of [3, 4]) {
            expect(dealerDealStyle(slot)).toEqual({ kind: "single", fromX: 0, flipAtMs: SINGLE_FLIP_AT_MS, pileTurnDeg: 0 });
        }
    });
    it("finishes the flop inside the bus's 1600ms street budget", () => {
        expect(FLOP_DONE_MS).toBeLessThanOrEqual(1600);
    });
});
