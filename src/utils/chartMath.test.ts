import { areaPath, cardShare, changePct, changeText, donutArcs, hourLabel, labelEvery, peakCell, smoothPath, tipShift } from "./chartMath";

describe("chart maths", () => {
    it("draws a smooth line through every point, and an area down to the baseline", () => {
        const d = smoothPath([[0, 10], [10, 0], [20, 10]]);
        expect(d.startsWith("M0.0,10.0")).toBe(true);
        expect(d.match(/C/g)).toHaveLength(2);
        expect(d.endsWith("20.0,10.0")).toBe(true);
        expect(areaPath([[0, 10], [20, 5]], 30)).toMatch(/L20\.0,30\.0 L0\.0,30\.0 Z$/);
        expect(smoothPath([])).toBe("");
        expect(smoothPath([[5, 5]])).toContain("L");
    });
    it("says the change, and nothing when there's no before", () => {
        expect(changePct(330, 281)).toBeCloseTo(17.4, 1);
        expect(changePct(5, 0)).toBeNull();
        expect(changePct(5, null)).toBeNull();
        expect(changeText(17.4)).toBe("▲ 17%");
        expect(changeText(-4.8)).toBe("▼ 4.8%");
        expect(changeText(-12)).toBe("▼ 12%");
        expect(changeText(0)).toBe("0%");
    });
    it("keeps the hover card inside the chart", () => {
        expect(tipShift(0, 7)).toBe(-12);
        expect(tipShift(3, 7)).toBe(-50);
        expect(tipShift(6, 7)).toBe(-88);
    });
    it("splits a donut into slices that add up to the ring", () => {
        const a = donutArcs([43, 20, 20, 9, 8]);
        expect(a.map(x => Math.round(x.pct))).toEqual([43, 20, 20, 9, 8]);
        expect(a[1].offset).toBeCloseTo(-43);
        expect(donutArcs([0, 0])[0].pct).toBe(0);
    });
    it("finds the busiest cell, and labels hours like people say them", () => {
        expect(peakCell([[0, 1], [5, 2]])).toEqual({ row: 1, col: 0, value: 5 });
        expect(peakCell([[0, 0]])).toBeNull();
        expect(hourLabel(21)).toBe("9pm");
        expect(hourLabel(0)).toBe("12am");
        expect(hourLabel(12)).toBe("12pm");
    });
    it("prints fewer labels when they'd crowd", () => {
        expect(labelEvery(7, 700)).toBe(1);
        expect(labelEvery(30, 700)).toBe(3);
    });
});

describe("cardShare", () => {
    it("gives a part of the total to two decimals", () => {
        expect(cardShare(193, 10000)).toBe("1.93%");
        expect(cardShare(5, 0)).toBe("—");
    });
});
