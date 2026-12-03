import { isEmpty, isNullish } from "@block52/ui-sdk/helpers";

/**
 * The maths behind the Block52 charts, shared word for word with the Circle console (Dzeezbtc/block52-club src/club/ui/chartMath.ts) so
 * both draw the same shapes. No React, no DOM.
 */

/** Round numbers for the scale, covering every value: 0 and about three steps, e.g. 0, 100, 200, 300. */
export function ticksFor(min: number, max: number): number[] {
    const span = Math.max(max - min, 1e-9);
    const raw = span / 3;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) ?? raw;
    const out: number[] = [];
    const top = Math.ceil(max / step - 1e-9) * step;
    for (let v = Math.floor(min / step + 1e-9) * step; v <= top + step * 1e-6; v += step) out.push(Math.round(v * 1e6) / 1e6);
    return out;
}

/** A smooth line through the points (Catmull-Rom as cubic Béziers), as an SVG path. */
export function smoothPath(pts: [number, number][]): string {
    if (isEmpty(pts)) return "";
    const f = (n: number) => n.toFixed(1);
    let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
    if (pts.length === 1) return `${d} L${f(pts[0][0] + 0.1)},${f(pts[0][1])}`;
    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] ?? pts[i];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[i + 2] ?? p2;
        d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
    }
    return d;
}

/** The area under a smooth line down to a baseline. */
export const areaPath = (pts: [number, number][], baseY: number): string =>
    isEmpty(pts) ? "" : `${smoothPath(pts)} L${pts[pts.length - 1][0].toFixed(1)},${baseY.toFixed(1)} L${pts[0][0].toFixed(1)},${baseY.toFixed(1)} Z`;

/** Percentage change, or null when there's nothing to compare with. */
export const changePct = (now: number, before: number | null | undefined): number | null => (isNullish(before) || before === 0 ? null : ((now - before) / Math.abs(before)) * 100);

/** "▲ 17%" / "▼ 4%". */
export const changeText = (pct: number): string => (isFlat(pct) ? "0%" : `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct) < 10 ? Math.abs(pct).toFixed(1).replace(/\.0$/, "") : Math.abs(pct).toFixed(0)}%`);

/** No real change (under 0.05%). */
export const isFlat = (pct: number): boolean => Math.abs(pct) < 0.05;

/** The colour class for a change: green up, red down, grey for none. */
export const changeTone = (pct: number | null): string => (isNullish(pct) || isFlat(pct) ? "text-gray-500" : pct > 0 ? "text-emerald-300" : "text-rose-300");

/** How far to slide a hover card so it stays inside the chart: left edge, middle, right edge. */
export const tipShift = (i: number, n: number): number => (i < n * 0.25 ? -12 : i > n * 0.72 ? -88 : -50);

/** Donut slices on a 100-long ring: each one's dash and where it starts, with a small gap between slices. */
export function donutArcs(values: number[], gap = 0.8): { dash: string; offset: number; pct: number }[] {
    const total = values.reduce((n, v) => n + Math.max(0, v), 0) || 1;
    let at = 0;
    return values.map(v => {
        const pct = (Math.max(0, v) / total) * 100;
        const len = Math.max(0, pct - (pct > gap * 2 ? gap : 0));
        const out = { dash: `${len.toFixed(2)} ${(100 - len).toFixed(2)}`, offset: -at, pct };
        at += pct;
        return out;
    });
}

/** The busiest cell of a grid (rows × columns), or null when it's empty. */
export function peakCell(grid: number[][]): { row: number; col: number; value: number } | null {
    let best: { row: number; col: number; value: number } | null = null;
    grid.forEach((r, row) => r.forEach((value, col) => {
        if (value > 0 && (!best || value > best.value)) best = { row, col, value };
    }));
    return best;
}

/** "9pm", "12am". */
export const hourLabel = (h: number): string => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "am" : "pm"}`;

/** Every how many labels to print so they never crowd: about one per 64px. */
export const labelEvery = (count: number, width: number): number => Math.max(1, Math.ceil(count / Math.max(2, Math.floor(width / 64))));

/** A part of a total as a percentage with two decimals, e.g. "1.93%", or "—" with no total. */
export const cardShare = (part: number, total: number): string => (total > 0 ? `${((part / total) * 100).toFixed(2)}%` : "—");
