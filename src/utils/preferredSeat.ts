import { hasValue, isNullish } from "@block52/ui-sdk/helpers";

/**
 * Preferred seat (ui#1032): where on the table a player always sees themselves,
 * whichever seat they actually sit in. The table turns so their seat shows at
 * that spot. Phones always use 6 o'clock.
 *
 * A spot is one of nine places around a 9-max table, numbered clockwise from
 * 6 o'clock (0) as the player looks at it: 0 bottom, then up the left side,
 * across the top and down the right. null means "don't turn the table": seat 1
 * stays at the bottom and everyone sits where they really are.
 */
export type PreferredSeat = number | null;

/** The places a player can pick, as on a 9-max table. */
export const PREFERRED_SEAT_SPOTS = 9;

/** 6 o'clock: the spot everyone had before (the old "Seat me at 6 o'clock", on by default). */
export const DEFAULT_PREFERRED_SEAT: PreferredSeat = 0;

/** Whether a value is a spot a player can pick. */
export const isPreferredSeatSpot = (value: number): boolean => Number.isInteger(value) && value >= 0 && value < PREFERRED_SEAT_SPOTS;

/**
 * The saved setting read back. "off" is no turning. A missing value falls back
 * to the old 6 o'clock switch: off there stays off, anything else is 6 o'clock.
 */
export const parsePreferredSeat = (stored: string | null, legacySeatAtBottom: string | null): PreferredSeat => {
    if (stored === "off") return null;
    if (hasValue(stored)) {
        const spot = Number(stored);
        if (isPreferredSeatSpot(spot)) return spot;
    }
    return legacySeatAtBottom === "false" ? null : DEFAULT_PREFERRED_SEAT;
};

/** How the setting is stored. */
export const storePreferredSeat = (seat: PreferredSeat): string => (isNullish(seat) ? "off" : String(seat));

/**
 * The place on a table of this size closest to the picked spot (by angle round
 * the table). A 6-max has no exact match for every 9-max spot, so the nearest
 * one wins; a tie goes to the earlier place.
 */
export const nearestPosition = (spot: number, tableSize: number): number => {
    if (tableSize <= 1) return 0;
    const angle = (spot / PREFERRED_SEAT_SPOTS) * 360;
    let best = 0;
    let bestGap = Infinity;
    for (let position = 0; position < tableSize; position++) {
        const raw = Math.abs((position / tableSize) * 360 - angle);
        const gap = Math.min(raw, 360 - raw);
        if (gap < bestGap - 1e-9) {
            best = position;
            bestGap = gap;
        }
    }
    return best;
};

/**
 * The table's turn (PlayerSeating's startIndex) that shows `mySeat` (1-based)
 * at the preferred spot. Position p shows seat ((p - startIndex + size) % size) + 1,
 * so startIndex = (p - (mySeat - 1)) mod size. 0 (no turn) when not seated or no preference.
 */
export const tableRotation = (preferred: PreferredSeat, mySeat: number, tableSize: number): number => {
    if (isNullish(preferred) || mySeat <= 0 || tableSize <= 0) return 0;
    const position = nearestPosition(preferred, tableSize);
    return (((position - (mySeat - 1)) % tableSize) + tableSize) % tableSize;
};

/**
 * Where to draw a spot on the picker's oval, as fractions of its width and
 * height (0..1), clockwise from the bottom centre as the player looks at it.
 */
export const spotPoint = (spot: number): { x: number; y: number } => {
    const radians = (spot / PREFERRED_SEAT_SPOTS) * 2 * Math.PI;
    return { x: 0.5 - 0.5 * Math.sin(radians), y: 0.5 + 0.5 * Math.cos(radians) };
};
