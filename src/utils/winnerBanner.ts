import { hasElements, isNumber } from "@block52/ui-sdk/helpers";
import { t } from "../i18n";
import { potLabel } from "@block52/poker-ui-core/utils/potDisplayUtils";

/**
 * Builds the last-pot winner banner text (ui#848) from the resolved winners.
 * Pure + typed so it can be unit-tested apart from the component.
 */
export interface BannerWinner {
    seat: number;
    /** "0.03" for cash (USDC), "1,240 chips" for SNG/tournaments. */
    formattedAmount: string;
    handName?: string;
    /** The engine's hand description, e.g. "Full House, 8s over 7s", shown as-is. */
    description?: string;
    /** "showdown" shows the winning hand; "uncontested" just shows the amount. */
    winType?: string;
    /** This winner's share of each pot, main pot first (ui#918). */
    pots?: { pot: number; formattedAmount: string }[];
}

/** A cash amount arrives as a bare decimal ("0.03"); tournament amounts already say "chips". */
const isCashAmount = (formattedAmount: string): boolean => /^[\d,.]+$/.test(formattedAmount);

/** "$0.03" for cash, "1,240 chips" unchanged. */
function bannerAmount(formattedAmount: string): string {
    return isCashAmount(formattedAmount) ? `$${formattedAmount}` : formattedAmount;
}

/** The pot's name ("Main Pot", "Side Pot 2") in the player's language. */
function translatedPotLabel(index: number, count: number): string {
    if (index === 0) return t("banner.mainPot");
    return count > 2 ? t("banner.sidePotNumber", { number: index }) : t("banner.sidePot");
}

/**
 * "Seat 3 wins the $12.50 pot with Full House, 8s over 7s", or for a
 * split pot "Split pot — Seat 3 $6.25 · Seat 5 $6.25". Null when there are no
 * winners.
 */
/**
 * Side pots (ui#918): one phrase per pot, main pot first, e.g. "Main Pot $24.40
 * to Seat 9 \u00b7 Side Pot $4.00 to Seat 2". Null when the engine didn't send
 * per-pot shares or there was only one pot, so the caller keeps the old text.
 */
function perPotBannerText(winners: BannerWinner[]): string | null {
    if (!winners.every(w => hasElements(w.pots))) return null;
    const byPot = new Map<number, { seat: number; formattedAmount: string }[]>();
    for (const w of winners) {
        for (const share of w.pots!) {
            const shares = byPot.get(share.pot) ?? [];
            shares.push({ seat: w.seat, formattedAmount: share.formattedAmount });
            byPot.set(share.pot, shares);
        }
    }
    if (byPot.size < 2) return null;
    const indexes = [...byPot.keys()].sort((a, b) => a - b);
    const count = indexes[indexes.length - 1] + 1;
    const phrases = indexes.map(index => {
        const shares = byPot.get(index)!;
        const label = translatedPotLabel(index, count);
        if (shares.length === 1) return t("banner.potToSeat", { pot: label, amount: bannerAmount(shares[0].formattedAmount), seat: shares[0].seat });
        return t("banner.potSplit", { pot: label, shares: shares.map(s => t("banner.seatAmount", { seat: s.seat, amount: bannerAmount(s.formattedAmount) })).join(" & ") });
    });
    // One player scooping every pot: no per-pot list, just the total (and their hand).
    if (winners.length === 1) {
        const w = winners[0];
        const hand = w.description || w.handName;
        const won = t("banner.winsTotal", { seat: w.seat, amount: bannerAmount(w.formattedAmount) });
        return w.winType === "showdown" && hand ? t("banner.withHand", { won, hand }) : won;
    }
    return phrases.join(" \u00b7 ");
}

export function winnerBannerText(winners: BannerWinner[] | null | undefined): string | null {
    if (!hasElements(winners)) return null;
    const perPot = perPotBannerText(winners);
    if (perPot) return perPot;
    if (winners.length === 1) {
        const w = winners[0];
        const engineHand = w.description || w.handName;
        // The engine's wording as-is, so the banner matches the seat labels and
        // hand log (wording changes belong upstream in the engine — see poker-vm).
        const won = isCashAmount(w.formattedAmount)
            ? t("banner.winsPot", { seat: w.seat, amount: bannerAmount(w.formattedAmount) })
            : t("banner.winsChips", { seat: w.seat, amount: w.formattedAmount });
        return w.winType === "showdown" && engineHand ? t("banner.withHand", { won, hand: engineHand }) : won;
    }
    return t("banner.split", { shares: winners.map(w => t("banner.seatAmount", { seat: w.seat, amount: bannerAmount(w.formattedAmount) })).join(" · ") });
}

/** Gap between the table's info bar and the banner (px). */
const BANNER_GAP_PX = 8;
/** Where the banner sits when there is no info bar to measure (px from the top). */
const BANNER_FALLBACK_TOP_PX = 108;

/**
 * The banner's top edge (px from the viewport top): just under the table's info
 * bar ("$0.01 / $0.02 · Hand #34 …"), whose height depends on the window size —
 * the header wraps to two lines in a narrow window, so a fixed offset can land
 * inside it.
 *
 * @param infoBarBottom The info bar's bottom edge, or null when it isn't rendered
 */
export function winnerBannerTop(infoBarBottom: number | null | undefined): number {
    return isNumber(infoBarBottom) ? Math.round(infoBarBottom) + BANNER_GAP_PX : BANNER_FALLBACK_TOP_PX;
}

/** How far past each clip edge the pill starts and finishes (px), so not even a sliver shows. */
export const BANNER_EDGE_MARGIN_PX = 6;

/**
 * How far the pill travels (px): from just past the window's right edge to just
 * past its left — the window's width, the pill's own width, and a margin at each
 * end. A plain pixel distance keeps the roll on the compositor (smooth even while
 * the table re-renders), unlike a calc() of vw and %.
 *
 * @param trackWidth The visible window's width (px)
 * @param pillWidth The pill's rendered width (px)
 */
export function winnerBannerRollDistance(trackWidth: number, pillWidth: number): number {
    return Math.round(trackWidth + pillWidth + 2 * BANNER_EDGE_MARGIN_PX);
}

/** The banner track's height (px), as in WinnerBanner.css. */
export const BANNER_TRACK_HEIGHT_PX = 48;
/** The pill itself is about this tall (px): the lane must fit it. */
const BANNER_PILL_HEIGHT_PX = 38;
/** Room kept clear around the pill: from the tool buttons and the seat below (px). */
const BANNER_CLEARANCE_PX = 6;

export interface BannerLaneInput {
    /** Bottom of the table's top bar, tool buttons included (px from the top). */
    headerBottom: number;
    /** Top of the highest seat (its cards, plate or empty-seat button), px from the top. */
    topSeatTop: number;
    /** Left edge of the tool buttons, if they sit on the banner's row (px), else null. */
    toolsLeft: number | null;
    viewportWidth: number;
}

export interface BannerLane {
    top: number;
    left: number;
    width: number;
}

/**
 * Where the winner banner rolls: centred in the empty strip between the top bar
 * and the top seat, so it never passes over anyone's cards, and narrowed (still
 * centred) so it stops short of the tool buttons. Null when that strip is too
 * thin for the pill, so the caller keeps its old spot.
 */
export function winnerBannerLane({ headerBottom, topSeatTop, toolsLeft, viewportWidth }: BannerLaneInput): BannerLane | null {
    const space = topSeatTop - headerBottom;
    if (!(space >= BANNER_PILL_HEIGHT_PX + BANNER_CLEARANCE_PX)) return null;
    const top = Math.round(headerBottom + (space - BANNER_TRACK_HEIGHT_PX) / 2);
    const defaultRight = viewportWidth * 0.8125;
    const right = isNumber(toolsLeft) ? Math.min(defaultRight, toolsLeft - 2 * BANNER_CLEARANCE_PX) : defaultRight;
    const width = Math.max(0, Math.round(2 * right - viewportWidth));
    return { top, left: Math.round((viewportWidth - width) / 2), width };
}

/** What sits on the felt above and below the banner's gap, and the felt's sides (window px). */
export interface FeltLaneInput {
    /** Bottom of the lowest thing in the top player's spot: his plate, cards or bet. */
    above: number;
    /** Top of the pot (or the board when there is no pot). */
    below: number;
    feltLeft: number;
    feltRight: number;
}

/** How far in from each side of the felt the banner track stops, as a share of the felt's width
 *  (the measure already pulls the sides in clear of any player beside the gap). */
const FELT_SIDE_INSET = 0.04;

/**
 * The banner's lane across the felt, in the gap between the top player's spot
 * and the pot (Dan, 12-07): over empty felt, inside the rail, so it never runs
 * over anyone's cards or stack. Null when the gap is too short for the pill.
 */
export function winnerBannerFeltLane({ above, below, feltLeft, feltRight }: FeltLaneInput): BannerLane | null {
    const space = below - above;
    const feltWidth = feltRight - feltLeft;
    if (!(space >= BANNER_PILL_HEIGHT_PX + 2 * BANNER_CLEARANCE_PX) || !(feltWidth > 0)) return null;
    const inset = Math.round(feltWidth * FELT_SIDE_INSET);
    return {
        top: Math.round(above + (space - BANNER_TRACK_HEIGHT_PX) / 2),
        left: Math.round(feltLeft + inset),
        width: Math.round(feltWidth - 2 * inset)
    };
}

/** The belt pill's parts (12-08): "SEAT 6" · "wins 950 chips" · "Two pair". */
export interface BannerParts {
    who: string;
    amount: string;
    hand: string | null;
}

/**
 * The pieces for the Flagship conveyor-belt pill, for a single winner of a single
 * pot. Null for a split or side pots, which keep the one-line text instead.
 */
export function winnerBannerParts(winners: BannerWinner[] | null | undefined): BannerParts | null {
    if (!hasElements(winners) || winners.length !== 1) return null;
    if (perPotBannerText(winners)) return null;
    const w = winners[0];
    // The short name ("Two Pair") reads better on the pill than the full description.
    const hand = w.winType === "showdown" ? w.handName || w.description || null : null;
    return { who: t("banner.seat", { seat: w.seat }), amount: t("banner.wins", { amount: bannerAmount(w.formattedAmount) }), hand };
}

/** Conveyor belt timing (ms): each slide in or out. */
export const BELT_MOVE_MS = 1100;
/**
 * The pill holds until the dealer button has landed on the next hand's dealer, then
 * a beat more before it rides out (Dan, 12-08).
 */
export const BELT_AFTER_DEALER_MS = 1000;
/** If no new hand comes (the last hand, a replay), it rides out after this long anyway. */
export const BELT_MAX_HOLD_MS = 8000;
/** The longest the belt can run, ride in to ride out. */
export const BELT_MAX_TOTAL_MS = BELT_MOVE_MS * 2 + BELT_MAX_HOLD_MS;

/**
 * Whether the dealer button has landed on a new seat since the pill rode in: it is on
 * a seat now, and not the seat it was on (or it was on none) when the pill came in.
 */
export function dealerButtonMoved<T>(atStart: T | null, now: T | null): boolean {
    return now !== null && now !== atStart;
}

/**
 * The space (px) between items on the belt: one is on, one is off, no crossover
 * (Dan, 12-08). The pill's front edge comes in at the window's right just as the
 * wordmark's last edge goes off the left, and the wordmark comes back the same way.
 */
export function beltGap(windowWidth: number): number {
    return Math.round(windowWidth);
}

/** A box on screen (px), as getBoundingClientRect gives it. */
export interface BeltBox {
    left: number;
    right: number;
    top: number;
    bottom: number;
}

/**
 * The widest belt window (px), centred on centreX, that fits inside the felt and
 * between the seats level with the belt's row (rowTop..rowBottom), less a margin
 * each side, so the belt never runs over a player (the phone table, where seats sit
 * beside the logo). Returns the room each side of the centre, as a total width.
 */
export function beltRoom(centreX: number, rowTop: number, rowBottom: number, felt: BeltBox, seats: BeltBox[], margin = 6): number {
    let left = felt.left;
    let right = felt.right;
    for (const s of seats) {
        if (s.bottom <= rowTop || s.top >= rowBottom) continue; // not level with the belt
        if (s.right <= centreX) left = Math.max(left, s.right);
        else if (s.left >= centreX) right = Math.min(right, s.left);
    }
    const half = Math.min(centreX - left, right - centreX) - margin;
    return Math.max(0, Math.floor(2 * half));
}

/**
 * Where the strip sits (translateX, px) at each stop of the belt, so the given
 * item's centre is at the window's centre: the first wordmark, the pill, the
 * second wordmark.
 */
export function beltStops(windowWidth: number, centres: [number, number, number]): [number, number, number] {
    return centres.map(c => Math.round(windowWidth / 2 - c)) as [number, number, number];
}
