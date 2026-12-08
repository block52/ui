/**
 * Chip movement on the felt (Dan's UI #3, #4, #7).
 *
 * - A bet, call or raise slides the seat's chips out from the player to the bet
 *   spot (#3).
 * - When a betting round closes, each seat's bet flies into the pot (#4).
 * - An ante slides out from the player to the bet spot, waits a beat, then glides
 *   into the pot pill in one smooth move (#7; smoothed 2026-12-08). The pot holds
 *   its number until the antes land, so it never jumps ahead of the chips.
 * - Antes go first (Dan, 12-08): when the table has antes, the blinds stay off the
 *   felt until the antes have landed in the pot, then the small blind slides out
 *   and the big blind right after it. The engine posts the antes with the big
 *   blind, so the small blind is held back until they arrive.
 *
 * Pure helpers; PlayerChipDisplay and ChipFlight run the motion.
 */
import { NonPlayerActionType, PlayerActionType, type ActionDTO } from "@block52/poker-vm-sdk";
import type { BetSide } from "../config/stageGeometry";
import { isBlank, isNullish, isString } from "@block52/ui-sdk/helpers";

/** How far, in px, chips start towards the player before sliding to the bet spot. */
export const SLIDE_DISTANCE_PX = 28;
/** An ante's three steps, ms: slide out from the player, a beat at the bet spot, the glide into the pot. */
export const ANTE_IN_MS = 240;
export const ANTE_HOLD_MS = 320;
export const ANTE_GLIDE_MS = 560;
/** The whole ante move, ms (one CSS animation, see .chip-ante in Table.css). */
export const ANTE_FLIGHT_MS = ANTE_IN_MS + ANTE_HOLD_MS + ANTE_GLIDE_MS;
/** When the antes reach the pot pill, ms: the pot shows the new amount then, not before. */
export const ANTE_LAND_MS = ANTE_FLIGHT_MS - 80;
/** After the antes land, the small blind slides out, then the big blind this much later, ms: "dunk, dunk". */
export const BLIND_GAP_MS = 220;
/** How far, in px, an ante waits from a blind already on the bet spot, so the two never overlap. */
export const ANTE_BESIDE_PX = 62;

const asAmount = (value: string | undefined): bigint => {
    if (!isString(value) || isBlank(value)) return 0n;
    try {
        return BigInt(value);
    } catch {
        return 0n;
    }
};

/** What a change in a seat's bet calls for: chips sliding in, the bet sweeping to the pot, or nothing. */
export function chipChange(previous: string | undefined, next: string | undefined): "slideIn" | "sweep" | null {
    const before = asAmount(previous);
    const after = asAmount(next);
    if (after > before && after > 0n) return "slideIn";
    if (before > 0n && after === 0n) return "sweep";
    return null;
}

/** Where sliding chips start: a short step from the bet spot towards the seat on that edge. */
export function slideStart(side: BetSide | undefined, distance = SLIDE_DISTANCE_PX): { x: number; y: number } {
    switch (side) {
        case "bottom":
            return { x: 0, y: distance };
        case "top":
            return { x: 0, y: -distance };
        case "left":
            return { x: -distance, y: 0 };
        case "right":
            return { x: distance, y: 0 };
        default:
            return { x: 0, y: distance };
    }
}

/**
 * Where an ante waits, relative to the bet spot. On its own it waits on the spot;
 * beside a blind (the small and big blind post their ante too) it waits next to
 * the blind's chips, along the rail: to the left on the top and bottom edges,
 * above on the side edges.
 */
export function anteRest(side: BetSide | undefined, besideBet: boolean, distance = ANTE_BESIDE_PX): { x: number; y: number } {
    if (!besideBet) return { x: 0, y: 0 };
    return side === "left" || side === "right" ? { x: 0, y: -Math.round(distance * 0.6) } : { x: -distance, y: 0 };
}

/**
 * The page's scale at an element: its on-screen width over its own (zoomed or
 * scaled tables). A move measured on screen is divided by it, so the chips land
 * where they were aimed. 1 when it can't be told.
 */
export function screenScale(onScreenWidth: number, ownWidth: number): number {
    if (!(ownWidth > 0) || !(onScreenWidth > 0)) return 1;
    const scale = onScreenWidth / ownWidth;
    return scale > 0.25 && scale < 4 ? scale : 1;
}

/** Whether a commit's actions hold any ante. */
export function hasAnte(actions: readonly Pick<ActionDTO, "action" | "amount">[]): boolean {
    return actions.some(a => a.action === NonPlayerActionType.ANTE && asAmount(a.amount) > 0n);
}

/** The move from an element's centre to its container's centre (the pot). */
export function towardCentre(element: { left: number; top: number; width: number; height: number }, container: { left: number; top: number; width: number; height: number }): { dx: number; dy: number } {
    return {
        dx: container.left + container.width / 2 - (element.left + element.width / 2),
        dy: container.top + container.height / 2 - (element.top + element.height / 2)
    };
}

/** The antes this seat posted among the given actions, as amounts. */
export function antesFor(seat: number, actions: readonly Pick<ActionDTO, "seat" | "action" | "amount">[]): string[] {
    return actions.filter(a => a.seat === seat && a.action === NonPlayerActionType.ANTE && asAmount(a.amount) > 0n).map(a => a.amount);
}

export interface BlindHoldInput {
    seat: number;
    /** The table charges antes this hand (gameOptions.ante above zero). */
    anteExpected: boolean;
    /** The hand's round; blinds and antes are posted in the "ante" round. */
    round: string | undefined;
    /** This hand's actions so far. */
    actions: readonly Pick<ActionDTO, "seat" | "action" | "amount">[];
    /** When this table saw the antes arrive (performance.now()), or null if it didn't see them arrive. */
    antesAt: number | null;
    now: number;
}

/**
 * Whether a seat's blind is kept off the felt so the antes go first (Dan, 12-08),
 * and when it comes out. Before the antes arrive, a posted blind waits. Once
 * they arrive, the small blind slides out when they land in the pot and the big
 * blind BLIND_GAP_MS later. A table that didn't see the antes arrive (opened
 * mid-hand) shows the blinds as they are.
 */
export function blindHold({ seat, anteExpected, round, actions, antesAt, now }: BlindHoldInput): { held: boolean; releaseAt: number | null } {
    const blind = actions.find(a => a.seat === seat && (a.action === PlayerActionType.SMALL_BLIND || a.action === PlayerActionType.BIG_BLIND));
    if (!blind) return { held: false, releaseAt: null };
    if (!hasAnte(actions)) return { held: anteExpected && round === "ante", releaseAt: null };
    if (isNullish(antesAt)) return { held: false, releaseAt: null };
    const releaseAt = antesAt + ANTE_LAND_MS + (blind.action === PlayerActionType.BIG_BLIND ? BLIND_GAP_MS : 0);
    return { held: now < releaseAt, releaseAt };
}
