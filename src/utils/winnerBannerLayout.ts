import { hasElements, isEmpty } from "@block52/ui-sdk/helpers";
import type { BannerLaneInput, FeltLaneInput } from "./winnerBanner";

/** The parts of a seat that sit highest on screen: its cards, its plate, or an empty-seat button. */
const SEAT_PARTS = '[data-part="hole-cards"], .badge-container, [data-part="vacant-seat"]';

/** Room left between the banner's track and a player beside it (px). */
const SIDE_GAP_PX = 8;

const visibleRects = (doc: Document, selector: string): DOMRect[] =>
    [...doc.querySelectorAll(selector)].map(el => el.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);

/**
 * Reads the Flagship table's layout for the winner banner's lane: the bottom of
 * the visible top bar (its tool buttons included), the top of the highest seat
 * in the upper half of the window, and where the tool buttons start. Null when
 * there is no Flagship top bar or no seat up top (other looks keep the old spot).
 */
export function measureBannerLaneInput(doc: Document): BannerLaneInput | null {
    const viewportHeight = doc.defaultView?.innerHeight ?? 0;
    const viewportWidth = doc.defaultView?.innerWidth ?? 0;
    const bars = visibleRects(doc, '[data-part="fs-topbar"]');
    const tools = visibleRects(doc, '[data-part="fs-tools"]');
    const seats = visibleRects(doc, SEAT_PARTS).filter(r => r.top < viewportHeight / 2);
    if (isEmpty(bars) || isEmpty(seats)) return null;
    const headerBottom = Math.max(...bars.map(r => r.bottom), ...tools.map(r => r.bottom));
    const topSeatTop = Math.min(...seats.map(r => r.top));
    // The tools only matter if they reach down into the strip.
    const toolsInStrip = tools.filter(r => r.bottom > Math.max(...bars.map(b => b.bottom)));
    return {
        headerBottom: hasElements(toolsInStrip) ? Math.max(...bars.map(r => r.bottom)) : headerBottom,
        topSeatTop,
        toolsLeft: hasElements(toolsInStrip) ? Math.min(...toolsInStrip.map(r => r.left)) : null,
        viewportWidth
    };
}

/**
 * Reads the felt for {@link winnerBannerFeltLane}: the felt's sides, the top of
 * the pot (or board), and the lowest bottom of the top player's plate, cards and
 * bet in the middle of the felt above it. Null without a felt or a pot/board.
 */
export function measureFeltLaneInput(doc: Document): FeltLaneInput | null {
    const felt = visibleRects(doc, ".fs-logo")[0];
    const pot = visibleRects(doc, ".pot-stack, .pot-display");
    const board = visibleRects(doc, '[data-part="board-column"]');
    if (!felt) return null;
    const lower = hasElements(pot) ? pot : board;
    if (isEmpty(lower)) return null;
    const below = Math.min(...lower.map(r => r.top));
    const middleLeft = felt.left + felt.width * 0.25;
    const middleRight = felt.right - felt.width * 0.25;
    const topSpot = visibleRects(doc, `${SEAT_PARTS}, .chip-position`).filter(
        r => r.bottom <= below && r.bottom > felt.top - 80 && r.right > middleLeft && r.left < middleRight
    );
    const above = hasElements(topSpot) ? Math.max(...topSpot.map(r => r.bottom)) : felt.top;
    // Players beside the gap (a 6- or 9-seat table's upper corners) cut the felt short on
    // their side; the lane stays centred, so both sides come in by the closer one.
    const centre = (felt.left + felt.right) / 2;
    let half = felt.width / 2;
    for (const r of visibleRects(doc, `${SEAT_PARTS}, .chip-position`)) {
        if (r.bottom <= above || r.top >= below) continue;
        if (r.left >= centre) half = Math.min(half, r.left - SIDE_GAP_PX - centre);
        else if (r.right <= centre) half = Math.min(half, centre - r.right - SIDE_GAP_PX);
    }
    return { above, below, feltLeft: centre - half, feltRight: centre + half };
}
