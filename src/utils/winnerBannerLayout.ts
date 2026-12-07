import { hasElements, isEmpty } from "@block52/ui-sdk/helpers";
import type { BannerLaneInput } from "./winnerBanner";

/** The parts of a seat that sit highest on screen: its cards, its plate, or an empty-seat button. */
const SEAT_PARTS = '[data-part="hole-cards"], .badge-container, [data-part="vacant-seat"]';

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
