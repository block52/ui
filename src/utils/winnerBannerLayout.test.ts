import { measureBannerLaneInput } from "./winnerBannerLayout";

const place = (html: string, rects: Record<string, Partial<DOMRect>>): Document => {
    document.body.innerHTML = html;
    for (const [id, r] of Object.entries(rects)) {
        const el = document.getElementById(id)!;
        const left = r.left ?? 0;
        const top = r.top ?? 0;
        const width = r.width ?? 100;
        const height = r.height ?? 20;
        el.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
    }
    return document;
};

beforeEach(() => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1231 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 947 });
});

describe("measureBannerLaneInput", () => {
    it("reads the bar, the top seat and the tools hanging below the bar", () => {
        const doc = place(
            `<div id="bar" data-part="fs-topbar"></div><div id="tools" data-part="fs-tools"></div>
             <div id="cards" data-part="hole-cards"></div><div id="plate" class="badge-container"></div><div id="low" class="badge-container"></div>`,
            {
                bar: { top: 0, height: 48, width: 1231 },
                tools: { top: 50, height: 26, left: 955, width: 260 },
                cards: { top: 117, height: 47 },
                plate: { top: 206, height: 48 },
                low: { top: 700, height: 48 }
            }
        );
        expect(measureBannerLaneInput(doc)).toEqual({ headerBottom: 48, topSeatTop: 117, toolsLeft: 955, viewportWidth: 1231 });
    });

    it("counts tools inside the bar as part of the bar", () => {
        const doc = place(`<div id="bar" data-part="fs-topbar"><div id="tools" data-part="fs-tools"></div></div><div id="cards" data-part="hole-cards"></div>`, {
            bar: { top: 0, height: 60, width: 1231 },
            tools: { top: 10, height: 30, left: 1000 },
            cards: { top: 140, height: 47 }
        });
        expect(measureBannerLaneInput(doc)).toEqual({ headerBottom: 60, topSeatTop: 140, toolsLeft: null, viewportWidth: 1231 });
    });

    it("ignores hidden tables' parts (zero size)", () => {
        const doc = place(`<div id="bar" data-part="fs-topbar"></div><div id="hidden" data-part="hole-cards"></div><div id="cards" data-part="hole-cards"></div>`, {
            bar: { top: 0, height: 48, width: 1231 },
            hidden: { top: 0, height: 0, width: 0 },
            cards: { top: 120, height: 47 }
        });
        expect(measureBannerLaneInput(doc)?.topSeatTop).toBe(120);
    });

    it("is null without a Flagship top bar or a seat up top", () => {
        expect(measureBannerLaneInput(place(`<div id="cards" data-part="hole-cards"></div>`, { cards: { top: 120 } }))).toBeNull();
        expect(measureBannerLaneInput(place(`<div id="bar" data-part="fs-topbar"></div><div id="low" class="badge-container"></div>`, { bar: { height: 48 }, low: { top: 700 } }))).toBeNull();
    });
});
