import { hasValue } from "@block52/ui-sdk/helpers";

/**
 * The Flagship winner belt (ui#848, Dan 12-08): the win rides a conveyor belt over
 * the felt's Block52 logo. All of its geometry and timing lives here as pure
 * functions, so WinnerBelt.tsx only measures (measureTable), calls these and
 * animates. Rects are window pixels, as getBoundingClientRect gives them.
 */

/** A box on screen (px). */
export interface BeltBox {
    left: number;
    right: number;
    top: number;
    bottom: number;
}

/** Which logo the belt rides over: the wordmark (landscape) or the "52" mark (upright phone). */
export type BeltLogo = "wordmark" | "mark";

/** What the belt needs from the table (see measureTable). */
export interface BeltTable {
    felt: BeltBox;
    logo: BeltBox;
    /** The community cards' column, or null when it isn't on screen. */
    board: BeltBox | null;
    seats: BeltBox[];
}

/** The pill's own size before scaling (offsetWidth / offsetHeight, px). */
export interface BeltPill {
    width: number;
    height: number;
}

/** Where the belt's window goes and how the pill is sized and spaced in it. */
export interface BeltLayout {
    left: number;
    top: number;
    width: number;
    height: number;
    /** The pill's scale. */
    scale: number;
    /** The soft fade at each end of the window (px): where the belt "turns under". */
    edge: number;
    /** The space between items on the strip (px). */
    gap: number;
}

// ---------- sizes ----------

/** The felt width (px) the pill is drawn for: at this width it shows at scale 1. */
export const FELT_DESIGN_WIDTH_PX = 819;
/** The pill grows and shrinks with the felt between these scales. */
export const BELT_SCALE_MIN = 0.75;
export const BELT_SCALE_MAX = 1.35;
/** The window's height at scale 1 (px): tall enough that the pill's glow fades out on its own. */
export const BELT_WINDOW_HEIGHT_PX = 110;
/** The fade at each end, as a share of the wordmark's width: about half a letter (Dan, 12-08). */
export const BELT_EDGE_SHARE = 0.027;
/** On the phone's small mark, the fade at each end (px), about as wide as the desktop's. */
export const BELT_MARK_EDGE_PX = 7;
/** Space kept between the pill and the community cards above it (px). */
export const BELT_BOARD_CLEARANCE_PX = 4;
/** Phone, no board on screen: the lane starts this far above the mark (px). */
export const BELT_PHONE_LANE_FALLBACK_PX = 48;
/** Phone: the pill stays this much shorter than its lane (px). */
export const BELT_PHONE_LANE_PAD_PX = 4;
/** Space kept between the belt and a seat beside it (px). */
export const BELT_SEAT_MARGIN_PX = 6;
/** Below this the pill's text gets too small to read on a phone, so it drops the hand name. */
export const BELT_MIN_READABLE_SCALE = 0.6;

// ---------- timing (ms) ----------

/** Each slide, in or out, at one steady speed (Dan, 12-08). */
export const BELT_MOVE_MS = 1100;
/** The pill holds until the next hand's dealer button lands, then this long more (Dan, 12-08). */
export const BELT_AFTER_DEALER_MS = 1000;
/** If no new hand comes (the last hand, a replay), it rides out after this long anyway. */
export const BELT_MAX_HOLD_MS = 8000;
/** The longest the belt can run, ride in to ride out. */
export const BELT_MAX_TOTAL_MS = BELT_MOVE_MS * 2 + BELT_MAX_HOLD_MS;
/** The banner's backstop clock runs this much past the belt, so the ride out always finishes first. */
export const BELT_UNMOUNT_GRACE_MS = 500;

/** The pill's starting scale: it grows with the felt, so it reads the same on a laptop and a big screen. */
export function beltBaseScale(feltWidth: number): number {
    return Math.min(BELT_SCALE_MAX, Math.max(BELT_SCALE_MIN, feltWidth / FELT_DESIGN_WIDTH_PX));
}

/**
 * The widest belt window (px), centred on centreX, that fits inside the felt and
 * between the seats level with the belt's row (rowTop..rowBottom), less a margin
 * each side, so the belt never runs over a player.
 */
export function beltRoom(centreX: number, rowTop: number, rowBottom: number, felt: BeltBox, seats: BeltBox[], margin = BELT_SEAT_MARGIN_PX): number {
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
 * The space between items on the belt: one is on, one is off, no crossover
 * (Dan, 12-08). The pill's front edge comes in at the window's right just as the
 * wordmark's last edge goes off the left, and the wordmark comes back the same way.
 */
export function beltGap(windowWidth: number): number {
    return Math.round(windowWidth);
}

/** The scale doesn't change the pill's layout box: this is the part of it that spills into the gap each side. */
function scaledSpill(pill: BeltPill, scale: number): number {
    return (pill.width * (scale - 1)) / 2;
}

/** The phone lane: between the board and the "52" mark, centred on the felt. */
function phoneLane(table: BeltTable, pill: BeltPill) {
    const { felt, logo, board, seats } = table;
    const laneTop = board ? board.bottom : logo.top - BELT_PHONE_LANE_FALLBACK_PX;
    const lane = Math.max(0, logo.top - laneTop);
    const scale = Math.min(beltBaseScale(felt.right - felt.left), (lane - BELT_PHONE_LANE_PAD_PX) / pill.height);
    const middle = laneTop + lane / 2;
    const centreX = (felt.left + felt.right) / 2;
    const pillHalf = (pill.height * scale) / 2;
    const room = beltRoom(centreX, middle - pillHalf, middle + pillHalf, felt, seats);
    return { scale, middle, centreX, room };
}

/**
 * Phone only: whether the pill must drop its hand name ("Two Pair") to stay
 * readable in the room between the seats beside the mark.
 */
export function beltNeedsShortPill(logo: BeltLogo, table: BeltTable, pill: BeltPill): boolean {
    if (logo !== "mark") return false;
    const { scale, room } = phoneLane(table, pill);
    return (room - 2 * BELT_MARK_EDGE_PX) / pill.width < Math.min(scale, BELT_MIN_READABLE_SCALE);
}

/**
 * Where the belt goes.
 *
 * Wordmark (landscape): centred on the wordmark, as wide as the pill or the
 * wordmark (whichever is wider) plus the fade, never over a player, and never up
 * into the community cards.
 *
 * Mark (upright phone, Dan 12-08): the "52" mark stays put and the pill rides
 * alone in a lane just above it, between the board and the mark, as wide as the
 * felt allows without reaching a seat level with it.
 */
export function beltLayout(logo: BeltLogo, table: BeltTable, pill: BeltPill): BeltLayout {
    const height = BELT_WINDOW_HEIGHT_PX * beltBaseScale(table.felt.right - table.felt.left);
    if (logo === "mark") {
        const lane = phoneLane(table, pill);
        const edge = BELT_MARK_EDGE_PX;
        const scale = Math.min(lane.scale, (lane.room - 2 * edge) / pill.width);
        const width = lane.room;
        return {
            left: lane.centreX - width / 2,
            top: lane.middle - height / 2,
            width,
            height,
            scale,
            edge,
            // Nothing else rides on the phone belt: the pill comes in at the right edge and goes out at the left.
            gap: width / 2 + scaledSpill(pill, scale)
        };
    }
    const { felt, logo: mark, board, seats } = table;
    const markWidth = mark.right - mark.left;
    const edge = markWidth * BELT_EDGE_SHARE;
    let scale = beltBaseScale(felt.right - felt.left);
    const pillHalf = (pill.height * scale) / 2;
    const middle = Math.max(board ? board.bottom + BELT_BOARD_CLEARANCE_PX + pillHalf : -Infinity, (mark.top + mark.bottom) / 2);
    const centreX = (mark.left + mark.right) / 2;
    const room = beltRoom(centreX, middle - pillHalf, middle + pillHalf, felt, seats);
    scale = Math.min(scale, (room - 2 * edge) / pill.width);
    const width = Math.min(Math.max(pill.width * scale, markWidth) + 2 * edge, room);
    return {
        left: centreX - width / 2,
        top: middle - height / 2,
        width,
        height,
        scale,
        edge,
        gap: beltGap(width) + scaledSpill(pill, scale)
    };
}

/**
 * Where the strip sits (translateX, px) at each stop of the belt, so the given
 * item's centre is at the window's centre: the first wordmark, the pill, the
 * second wordmark.
 */
export function beltStops(windowWidth: number, centres: [number, number, number]): [number, number, number] {
    return centres.map(c => Math.round(windowWidth / 2 - c)) as [number, number, number];
}

/**
 * Whether the dealer button has landed on a new seat since the pill rode in: it is on
 * a seat now, and not the seat it was on (or it was on none) when the pill came in.
 */
export function dealerButtonMoved(atStart: number | null, now: number | null): boolean {
    return hasValue(now) && now !== atStart;
}

/** How long after the dealer button lands the pill rides out: a beat, but never before it has finished riding in. */
export function beltRideOutDelay(msSinceRideIn: number): number {
    return Math.max(BELT_AFTER_DEALER_MS, BELT_MOVE_MS - msSinceRideIn);
}

/**
 * One slide of the belt strip, at one steady speed (Dan, 12-08). A translate on the
 * Web Animations API runs on the compositor, so the main thread does no per-frame work.
 */
export function slideBelt(strip: HTMLElement, from: number, to: number): Animation {
    return strip.animate([{ transform: `translate3d(${from}px, 0, 0)` }, { transform: `translate3d(${to}px, 0, 0)` }], {
        duration: BELT_MOVE_MS,
        easing: "linear",
        fill: "forwards"
    });
}
