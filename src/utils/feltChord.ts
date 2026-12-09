/**
 * The table's felt is a stadium: a rectangle with fully rounded ends (its
 * border-radius is at least half its height). The winner banner (ui#848) rolls
 * through a band across the felt, and it must stay inside the felt's oval line,
 * gliding in and out behind it instead of running over the rail.
 */
export interface FeltBox {
    left: number;
    top: number;
    width: number;
    height: number;
    /** The felt's border-radius in px, as CSS gives it (it may be bigger than half the height). */
    radius: number;
}

export interface FeltChord {
    left: number;
    width: number;
}

/**
 * Where a horizontal band (bandTop to bandBottom, px from the viewport top)
 * fits inside the felt's oval, kept `inset` px clear of the line. The band is
 * measured at its edge nearest the rounded ends' top or bottom, so its corners
 * stay inside too. Null when the band isn't wholly on the felt, or the space left
 * is empty.
 */
export function feltChord(felt: FeltBox, bandTop: number, bandBottom: number, inset: number): FeltChord | null {
    if (!(felt.width > 0 && felt.height > 0) || bandTop < felt.top || bandBottom > felt.top + felt.height) return null;
    const r = Math.min(felt.radius, felt.height / 2, felt.width / 2);
    const centreY = felt.top + felt.height / 2;
    // The rounded ends span the felt's whole height only when r is half the height;
    // otherwise the middle band runs straight to the rectangle's sides.
    const straight = felt.height / 2 - r;
    const dy = Math.max(Math.abs(bandTop - centreY), Math.abs(bandBottom - centreY)) - straight;
    const half = dy <= 0 ? r : dy >= r ? 0 : Math.sqrt(r * r - dy * dy);
    const left = felt.left + r - half + inset;
    const right = felt.left + felt.width - r + half - inset;
    const width = Math.round(right - left);
    return width > 0 ? { left: Math.round(left), width } : null;
}

export interface LineBox {
    left: number;
    top: number;
    width: number;
    height: number;
}

/**
 * The felt's thin inner line (its ::after oval), in viewport px. The insets are
 * read in the felt's own px and scaled by however much the table stage is scaled.
 * Null when the skin draws no such line.
 */
export function feltLineBox(felt: HTMLElement): LineBox | null {
    const after = getComputedStyle(felt, "::after");
    if (!after.content || after.content === "none" || after.position !== "absolute") return null;
    const box = felt.getBoundingClientRect();
    const scale = felt.offsetWidth > 0 ? box.width / felt.offsetWidth : 1;
    const top = parseFloat(after.top) * scale;
    const left = parseFloat(after.left) * scale;
    const right = parseFloat(after.right) * scale;
    const bottom = parseFloat(after.bottom) * scale;
    if (![top, left, right, bottom].every(Number.isFinite)) return null;
    const width = box.width - left - right;
    const height = box.height - top - bottom;
    return width > 0 && height > 0 ? { left: Math.round(box.left + left), top: Math.round(box.top + top), width: Math.round(width), height: Math.round(height) } : null;
}

/**
 * A CSS clip-path for a stadium (fully rounded ends) `width` wide and `height`
 * tall, starting `y` px below the clipped element's top: the shape of the felt's
 * inner line, in the banner track's own coordinates.
 */
export function stadiumClipPath(width: number, y: number, height: number): string {
    const r = Math.min(height, width) / 2;
    const f = (n: number) => Math.round(n * 10) / 10;
    return `path("M ${f(r)} ${f(y)} H ${f(width - r)} A ${f(r)} ${f(r)} 0 0 1 ${f(width - r)} ${f(y + height)} H ${f(r)} A ${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(y)} Z")`;
}

/** A box the winner banner passes behind: one player's avatar, plate and cards together. */
export interface BannerHole {
    left: number;
    top: number;
    width: number;
    height: number;
}

/**
 * A clip that shows the whole width x height window except the holes, so the
 * winner banner slides behind every player instead of over them (Dan, 12-08).
 * Coordinates are the window's own; holes may run past its edges. Holes must not
 * overlap each other (the even-odd rule would show an overlap again), so the
 * caller gives one box per player.
 */
export function holesClipPath(width: number, height: number, holes: BannerHole[]): string {
    const f = (n: number) => Math.round(n * 10) / 10;
    const parts = [`M 0 0 H ${f(width)} V ${f(height)} H 0 Z`];
    for (const h of holes) {
        if (h.width <= 0 || h.height <= 0) continue;
        parts.push(`M ${f(h.left)} ${f(h.top)} H ${f(h.left + h.width)} V ${f(h.top + h.height)} H ${f(h.left)} Z`);
    }
    return `path(evenodd, "${parts.join(" ")}")`;
}
