/**
 * The Flagship's dealer-style board deal (Dan, 12-07): the flop drops as one
 * face-down pile on the first card's spot, is fanned out to its three spots,
 * then turned over left to right: first card, second, third (Dan, 12-08). The turn and the
 * river each drop face down on their spot and turn over.
 *
 * All times in ms from the moment the card is put on the board. The whole flop
 * is done by FLOP_DONE_MS, inside the bus's ack budget for a street
 * (CARD_STAGGER_MS × 3 + CARD_DROP_MS = 1600ms).
 */

/** One board card's width plus the gap between cards, in table px (85 + 8). */
export const BOARD_CARD_PITCH_PX = 93;
/**
 * The flop's drop and fan, one animation: the pile lands by 300ms, rests, then
 * fans out from 360ms to the end, all three cards together on one smooth
 * ease-in-out, so they spread like a ribbon and reach their spots at the same
 * moment (Dan, 12-08: no card shooting out ahead).
 */
export const FLOP_MOVE_MS = 900;
/** When the first flop card (the one on the left) starts to turn over. */
export const FLOP_FIRST_FLIP_MS = 920;
/** Gap between one flop card turning and the next. */
export const FLOP_FLIP_GAP_MS = 150;
/** How long one card takes to turn over. */
export const FLIP_MS = 340;
/** The turn's and the river's drop. */
export const SINGLE_DROP_MS = 420;
/** When a turn or river card starts to turn over, after it has landed. */
export const SINGLE_FLIP_AT_MS = 480;
export const FLOP_DONE_MS = FLOP_FIRST_FLIP_MS + 2 * FLOP_FLIP_GAP_MS + FLIP_MS;

export interface DealerDealStyle {
    /** "flop" (drop in a pile, fan, flip) or "single" (drop, flip). */
    kind: "flop" | "single";
    /** How far left of its own spot the card starts (the pile sits on the flop's first spot), table px. */
    fromX: number;
    /** When it starts to turn over. */
    flipAtMs: number;
    /** A twist while the cards lie in the pile (deg). 0: the pile is neat. */
    pileTurnDeg: number;
}

/** How board slot `slot` (0–4) is dealt. */
export const dealerDealStyle = (slot: number): DealerDealStyle => {
    if (slot >= 0 && slot < 3) {
        return {
            kind: "flop",
            fromX: -slot * BOARD_CARD_PITCH_PX,
            // Left to right: the first card, then the second, then the third.
            flipAtMs: FLOP_FIRST_FLIP_MS + slot * FLOP_FLIP_GAP_MS,
            // A neat pile, no twist (Dan, 12-08): the first card stays dead still and the
            // other two slide straight out, evenly spaced the whole way.
            pileTurnDeg: 0
        };
    }
    return { kind: "single", fromX: 0, flipAtMs: SINGLE_FLIP_AT_MS, pileTurnDeg: 0 };
};
