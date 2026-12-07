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
