import React, { useEffect, useId, useLayoutEffect, useMemo, useState } from "react";
import { hasElements, hasValue, isEmpty, isNullish } from "@block52/ui-sdk/helpers";
import { areaPath, changePct, changeText, changeTone, donutArcs, hourLabel, labelEvery, peakCell, smoothPath, ticksFor, tipShift } from "../../utils/chartMath";

/**
 * The Block52 charts, dependency-free SVG. The Circle console has the same kit (Dzeezbtc/block52-club src/club/ui/charts.tsx), with the
 * same colours, motion and behaviour, so every graph on both looks and works alike:
 * - TrendChart: one series over time as a glowing wave, bars or a table (the viewer picks; the pick is remembered),
 *   a hover card, an optional "before" series to compare, and zooming in (a month → days → hours) with a back trail.
 * - Sparkline, Donut, Gauge, HeatGrid, ShareBar, ProgressBar, and useCountUp for numbers that count up.
 */

export { ticksFor };

export interface Point {
    key: string;
    value: number;
}

export const CHART = {
    violet: "#a78bfa",
    magenta: "#e879f9",
    cyan: "#22d3ee",
    green: "#34d399",
    amber: "#fbbf24",
    rose: "#fb7185",
    grid: "#22253a",
    axis: "#8b8fa6",
    ghost: "#5b5f78"
};

/** Tracks an element's size, so a chart can be drawn at the size it's shown. A callback ref, so it starts measuring
 * whenever the box appears (e.g. after the data loads), not only on the first render. */
function useSize<T extends HTMLElement>(): [(el: T | null) => void, { w: number; h: number }] {
    const [el, setEl] = useState<T | null>(null);
    const [size, setSize] = useState({ w: 0, h: 0 });
    useLayoutEffect(() => {
        if (!el || typeof ResizeObserver === "undefined") return;
        const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
        ro.observe(el);
        return () => ro.disconnect();
    }, [el]);
    return [setEl, size];
}

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** A number that counts up from 0 to `to` when it first shows (or straight to it, for people who turn motion off). */
export function useCountUp(to: number, ms = 900): number {
    const [v, setV] = useState(() => (reducedMotion() ? to : 0));
    useEffect(() => {
        if (reducedMotion()) return setV(to);
        let raf = 0;
        const start = performance.now();
        const tick = (now: number) => {
            const t = Math.min(1, (now - start) / ms);
            setV(to * (1 - (1 - t) ** 3));
            if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [to, ms]);
    return v;
}

// ── Wave / Bars / Table: one choice for every chart, kept in this browser.

export type ChartStyle = "wave" | "bars" | "table";
const STYLE_KEY = "b52.chartStyle";
const STYLE_EVENT = "b52-chart-style";
const readStyle = (): ChartStyle | null => {
    try {
        const v = localStorage.getItem(STYLE_KEY);
        return v === "wave" || v === "bars" || v === "table" ? v : null;
    } catch {
        return null;
    }
};
export function useChartStyle(fallback: ChartStyle = "wave"): [ChartStyle, (s: ChartStyle) => void] {
    const [style, setStyle] = useState<ChartStyle>(() => readStyle() ?? fallback);
    useEffect(() => {
        const on = () => setStyle(readStyle() ?? fallback);
        window.addEventListener(STYLE_EVENT, on);
        return () => window.removeEventListener(STYLE_EVENT, on);
    }, [fallback]);
    const pick = (s: ChartStyle) => {
        try {
            localStorage.setItem(STYLE_KEY, s);
        } catch {
            // private mode: the choice lasts until the page closes
        }
        setStyle(s);
        window.dispatchEvent(new Event(STYLE_EVENT));
    };
    return [style, pick];
}

const STYLE_ICONS: Record<ChartStyle, string> = { wave: "M1 10 C4 3 6 3 8 7 S12 11 13 4", bars: "M2 13V7 M7 13V2 M12 13V9", table: "M1.5 3h11 M1.5 7h11 M1.5 11h11" };

export const ChartSwitch: React.FC<{ value: ChartStyle; onChange: (s: ChartStyle) => void }> = ({ value, onChange }) => (
    <div role="group" aria-label="Chart style" className="flex gap-0.5 rounded-[10px] border border-[#262a3f] bg-[#0b0d16] p-[3px]">
        {(["wave", "bars", "table"] as const).map(s => (
            <button
                key={s}
                type="button"
                aria-pressed={value === s}
                onClick={() => onChange(s)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-[7px] px-2.5 text-xs font-semibold capitalize ${value === s ? "text-white shadow-[0_4px_14px_rgba(124,58,237,.35)]" : "text-gray-400 hover:text-gray-200"}`}
                style={value === s ? { background: "linear-gradient(135deg,#7c3aed,#a21caf)" } : undefined}
            >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                    <path d={STYLE_ICONS[s]} />
                </svg>
                {s}
            </button>
        ))}
    </div>
);

// ── TrendChart

export interface ChartLevel {
    /** Shown in the back trail, e.g. "November" or "Friday 27". */
    title?: string;
    points: Point[];
    /** The same points one period earlier, drawn faintly behind. */
    compare?: Point[];
    /** Short label under the chart, e.g. "Fri 27". */
    label?: (key: string) => string;
    /** Full label in the hover card and table, e.g. "Friday 27 November". */
    full?: (key: string) => string;
    /** One step in from a point, or null where it can't go further. */
    zoom?: (p: Point) => ChartLevel | null;
    /** Says what a click does, e.g. "Tap a day to see it hour by hour". */
    zoomHint?: string;
}

export const TrendChart: React.FC<
    ChartLevel & {
        format?: (n: number) => string;
        axisFormat?: (n: number) => string;
        /** Green above zero, red below (net results). */
        signed?: boolean;
        height?: number;
        /** Grow to the height of the box it sits in (at least `height`). */
        fill?: boolean;
        compareLabel?: string;
        /** More lines for the hover card, e.g. hands that day. */
        extra?: (p: Point) => [string, string][];
        /** Always this style, with no switch (e.g. bars for one per agent). */
        only?: ChartStyle;
        /** What a click on a point does where it can't zoom, e.g. open that block. */
        onPick?: (p: Point) => void;
        ariaLabel?: string;
    }
> = ({ format = String, axisFormat, signed, height = 220, fill, compareLabel = "Before", extra, only, onPick, ariaLabel, ...root }) => {
    const [stack, setStack] = useState<ChartLevel[]>([root]);
    // A new period (or new data) starts over at the top.
    const rootSig = root.points.map(p => `${p.key}:${p.value}`).join("|");
    useEffect(() => setStack([root]), [rootSig]); // eslint-disable-line react-hooks/exhaustive-deps
    const level = stack[stack.length - 1];
    const [picked, setStyle] = useChartStyle();
    const style = only ?? picked;
    const noSwitch = !!only;
    const [hover, setHover] = useState<number | null>(null);
    const [box, size] = useSize<HTMLDivElement>();
    const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
    const label = level.label ?? ((k: string) => k);
    const full = level.full ?? label;
    const points = level.points;
    const compare = level.compare && level.compare.length === points.length ? level.compare : undefined;
    const n = points.length;
    const zoomIn = (i: number) => {
        const next = level.zoom?.(points[i]);
        if (next && hasElements(next.points)) {
            setHover(null);
            setStack([...stack, next]);
        }
    };
    // Whether a point opens up: every point does where the level can zoom (an empty one just stays put).
    const canZoom = (_i: number) => !!level.zoom;

    const W = Math.max(size.w, 240);
    const H = fill ? Math.max(size.h, height) : height;
    const all = points.map(p => p.value).concat(compare?.map(p => p.value) ?? []);
    const ticks = ticksFor(Math.min(0, ...all), Math.max(0, ...all));
    const max = ticks[ticks.length - 1] ?? 1;
    const min = ticks[0] ?? 0;
    const tickText = axisFormat ?? ((v: number) => format(v).replace(/\.00$/, ""));
    const pad = { top: 14, bottom: 24, left: Math.min(72, 12 + Math.max(...ticks.map(t => tickText(t).length)) * 6.4), right: 8 };
    const innerW = W - pad.left - pad.right;
    const innerH = H - pad.top - pad.bottom;
    const y = (v: number) => pad.top + ((max - v) / (max - min || 1)) * innerH;
    const x = (i: number) => pad.left + ((i + 0.5) * innerW) / Math.max(n, 1);
    const y0 = y(0);
    const pts = points.map((p, i) => [x(i), y(p.value)] as [number, number]);
    const cpts = compare?.map((p, i) => [x(i), y(p.value)] as [number, number]);
    const every = labelEvery(n, innerW);
    const colW = innerW / Math.max(n, 1);
    const bw = Math.min(40, colW * (compare ? 0.5 : 0.66));
    const best = points.reduce((b, p, i) => (p.value > points[b].value ? i : b), 0);
    const h = hasValue(hover) && hover < n ? hover : null;
    const drawKey = `${stack.length}-${style}-${n}`;

    const hoverCard =
        isNullish(h) ? null : (
            <div
                className="pointer-events-none absolute top-0 z-10 min-w-[190px] rounded-2xl border border-violet-400/40 bg-[rgba(20,18,34,.93)] px-3.5 py-3 shadow-[0_16px_40px_rgba(0,0,0,.5),0_0_24px_rgba(124,58,237,.25)] backdrop-blur"
                style={{ left: x(h), transform: `translateX(${tipShift(h, n)}%)` }}
            >
                <div className="text-xs font-semibold text-violet-300">{full(points[h].key)}</div>
                <div className={`b52c-num text-[22px] font-bold ${signed && points[h].value < 0 ? "text-rose-300" : "text-white"}`}>{format(points[h].value)}</div>
                {compare && (
                    <div className="flex justify-between gap-4 text-xs text-gray-400">
                        <span>{compareLabel}</span>
                        <span className="text-gray-200">{format(compare[h].value)}</span>
                    </div>
                )}
                {extra?.(points[h]).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 text-xs text-gray-400">
                        <span>{k}</span>
                        <span className="text-gray-200">{v}</span>
                    </div>
                ))}
                {(() => {
                    const c = changePct(points[h].value, compare ? compare[h].value : h > 0 ? points[h - 1].value : null);
                    return isNullish(c) ? null : (
                        <div className={`mt-1 text-xs font-semibold ${changeTone(c)}`}>
                            {changeText(c)} vs {compare ? compareLabel.toLowerCase() : "the one before"}
                            {h === best && n > 2 ? " · the best here" : ""}
                        </div>
                    );
                })()}
                {canZoom(h) && <div className="mt-1 text-[11px] text-violet-300">Click to zoom in</div>}
            </div>
        );

    return (
        <div className={`flex flex-col gap-3 ${fill ? "h-full" : ""}`}>
            {(!noSwitch || stack.length > 1) && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <nav aria-label="Zoom level" className="flex flex-wrap items-center gap-1 text-[13px]">
                        {stack.length > 1 &&
                            stack.map((l, i) => (
                                <React.Fragment key={i}>
                                    {i > 0 && <span className="text-gray-600" aria-hidden="true">›</span>}
                                    <button
                                        type="button"
                                        aria-current={i === stack.length - 1 ? "page" : undefined}
                                        onClick={() => {
                                            setHover(null);
                                            setStack(stack.slice(0, i + 1));
                                        }}
                                        className={`min-h-[32px] rounded-lg px-2 font-semibold ${i === stack.length - 1 ? "bg-violet-500/15 text-white" : "text-violet-300 hover:text-violet-200"}`}
                                    >
                                        {l.title ?? "All"}
                                    </button>
                                </React.Fragment>
                            ))}
                        {stack.length === 1 && level.zoomHint && <span className="text-xs text-gray-500">{level.zoomHint}</span>}
                    </nav>
                    {!noSwitch && <ChartSwitch value={style} onChange={setStyle} />}
                </div>
            )}
            {n === 0 ? (
                <div className="py-10 text-center text-sm text-gray-500">No data for this period.</div>
            ) : style === "table" ? (
                <div className="overflow-x-auto rounded-xl border border-[#23263a]">
                    <table className="w-full min-w-[420px] text-sm">
                        <thead>
                            <tr className="border-b border-[#23263a] text-[11px] uppercase tracking-wider text-gray-500">
                                <th className="px-4 py-2.5 text-left font-semibold">When</th>
                                <th className="px-4 py-2.5 text-right font-semibold">Value</th>
                                {compare && <th className="px-4 py-2.5 text-right font-semibold">{compareLabel}</th>}
                                <th className="px-4 py-2.5 text-right font-semibold">Change</th>
                            </tr>
                        </thead>
                        <tbody>
                            {points.map((p, i) => {
                                const c = changePct(p.value, compare ? compare[i].value : i > 0 ? points[i - 1].value : null);
                                return (
                                    <tr key={p.key} className={`border-b border-[#1a1d2c] ${i === best ? "bg-emerald-400/5" : ""}`}>
                                        <td className="px-4 py-2.5">
                                            {canZoom(i) ? (
                                                <button type="button" onClick={() => zoomIn(i)} className="text-violet-300 underline underline-offset-4 hover:text-violet-200">
                                                    {full(p.key)}
                                                </button>
                                            ) : (
                                                <span className="text-gray-200">{full(p.key)}</span>
                                            )}
                                        </td>
                                        <td className={`b52c-num px-4 py-2.5 text-right font-semibold ${signed && p.value < 0 ? "text-rose-300" : "text-white"}`}>{format(p.value)}</td>
                                        {compare && <td className="b52c-num px-4 py-2.5 text-right text-gray-400">{format(compare[i].value)}</td>}
                                        <td className={`b52c-num px-4 py-2.5 text-right font-semibold ${changeTone(c)}`}>{isNullish(c) ? "—" : changeText(c)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div ref={box} className={`relative ${fill ? "min-h-0 flex-1" : ""}`} style={fill ? { minHeight: height } : { height }} onMouseLeave={() => setHover(null)}>
                    {size.w > 0 && (
                        <svg key={drawKey} width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block overflow-visible" role="img" aria-label={ariaLabel ?? "Chart"}>
                            <defs>
                                <linearGradient id={`a${uid}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={CHART.violet} stopOpacity=".5" />
                                    <stop offset="60%" stopColor="#c026d3" stopOpacity=".12" />
                                    <stop offset="100%" stopColor="#c026d3" stopOpacity="0" />
                                </linearGradient>
                                <linearGradient id={`l${uid}`} x1="0" y1="0" x2="1" y2="0">
                                    <stop offset="0%" stopColor={CHART.violet} />
                                    <stop offset="100%" stopColor={CHART.magenta} />
                                </linearGradient>
                                <linearGradient id={`b${uid}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={CHART.magenta} />
                                    <stop offset="100%" stopColor="#7c3aed" />
                                </linearGradient>
                                <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={CHART.green} stopOpacity=".45" />
                                    <stop offset="100%" stopColor={CHART.green} stopOpacity="0.02" />
                                </linearGradient>
                                <linearGradient id={`r${uid}`} x1="0" y1="1" x2="0" y2="0">
                                    <stop offset="0%" stopColor={CHART.rose} stopOpacity=".45" />
                                    <stop offset="100%" stopColor={CHART.rose} stopOpacity="0.02" />
                                </linearGradient>
                                <clipPath id={`up${uid}`}>
                                    <rect x="0" y="0" width={W} height={y0} />
                                </clipPath>
                                <clipPath id={`dn${uid}`}>
                                    <rect x="0" y={y0} width={W} height={Math.max(0, H - y0)} />
                                </clipPath>
                                <filter id={`f${uid}`} x="-10%" y="-40%" width="120%" height="180%">
                                    <feGaussianBlur stdDeviation="5" result="b" />
                                    <feMerge>
                                        <feMergeNode in="b" />
                                        <feMergeNode in="SourceGraphic" />
                                    </feMerge>
                                </filter>
                            </defs>
                            {ticks.map(t => (
                                <g key={t}>
                                    <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#33374f" : CHART.grid} strokeDasharray={t === 0 ? undefined : "3 6"} />
                                    <text x={pad.left - 8} y={y(t) + 3.5} fontSize={11} fill={CHART.axis} textAnchor="end">
                                        {tickText(t)}
                                    </text>
                                </g>
                            ))}
                            {style === "wave" ? (
                                <>
                                    {cpts && <path d={smoothPath(cpts)} fill="none" stroke={CHART.ghost} strokeWidth={2} strokeDasharray="5 6" />}
                                    {signed ? (
                                        <>
                                            <path className="b52c-fade" d={areaPath(pts, y0)} fill={`url(#g${uid})`} clipPath={`url(#up${uid})`} />
                                            <path className="b52c-fade" d={areaPath(pts, y0)} fill={`url(#r${uid})`} clipPath={`url(#dn${uid})`} />
                                            <path className="b52c-draw" pathLength={1} d={smoothPath(pts)} fill="none" stroke={CHART.green} strokeWidth={3} strokeLinecap="round" clipPath={`url(#up${uid})`} filter={`url(#f${uid})`} />
                                            <path className="b52c-draw" pathLength={1} d={smoothPath(pts)} fill="none" stroke={CHART.rose} strokeWidth={3} strokeLinecap="round" clipPath={`url(#dn${uid})`} filter={`url(#f${uid})`} />
                                        </>
                                    ) : (
                                        <>
                                            <path className="b52c-fade" d={areaPath(pts, y0)} fill={`url(#a${uid})`} />
                                            <path className="b52c-draw" pathLength={1} d={smoothPath(pts)} fill="none" stroke={`url(#l${uid})`} strokeWidth={3.5} strokeLinecap="round" filter={`url(#f${uid})`} />
                                        </>
                                    )}
                                    {pts.map(([px, py], i) =>
                                        n <= 14 || i === h || i === n - 1 ? (
                                            <circle key={i} cx={px} cy={py} r={i === h ? 7 : n > 14 ? 4 : i === n - 1 ? 5.5 : 4.5} fill="#0e1019" stroke={i === h || i === n - 1 ? "#f0abfc" : CHART.violet} strokeWidth={2.5} />
                                        ) : null
                                    )}
                                </>
                            ) : (
                                points.map((p, i) => {
                                    const top = Math.min(y(p.value), y0);
                                    const bh = Math.max(1, Math.abs(y(p.value) - y0));
                                    const neg = signed && p.value < 0;
                                    return (
                                        <g key={p.key}>
                                            {compare && <rect x={x(i) + bw / 2 - 1} y={Math.min(y(compare[i].value), y0)} width={Math.max(3, Math.min(10, bw / 3))} height={Math.max(1, Math.abs(y(compare[i].value) - y0))} rx={3} fill="#2a2d44" />}
                                            <rect
                                                className="b52c-grow"
                                                style={{ animationDelay: `${Math.min(i * 25, 400)}ms` }}
                                                x={x(i) - bw / 2 - (compare ? 3 : 0)}
                                                y={top}
                                                width={Math.max(2, bw)}
                                                height={bh}
                                                rx={Math.min(8, bw / 3)}
                                                fill={signed ? (neg ? CHART.rose : CHART.green) : `url(#b${uid})`}
                                                opacity={isNullish(h) || h === i ? 1 : 0.5}
                                            />
                                        </g>
                                    );
                                })
                            )}
                            {hasValue(h) && <line x1={x(h)} x2={x(h)} y1={pad.top} y2={H - pad.bottom} stroke="rgba(232,121,249,.45)" />}
                            {points.map((p, i) =>
                                i % every === 0 || i === n - 1 ? (
                                    <text key={p.key} x={x(i)} y={H - 6} fontSize={11.5} fontWeight={600} fill={i === h ? "#f5d0fe" : CHART.axis} textAnchor="middle">
                                        {i % every === 0 || every === 1 ? label(p.key) : ""}
                                    </text>
                                ) : null
                            )}
                        </svg>
                    )}
                    <div className="absolute grid" style={{ left: pad.left, right: pad.right, top: 0, bottom: pad.bottom, gridTemplateColumns: `repeat(${Math.max(n, 1)}, minmax(0, 1fr))` }}>
                        {points.map((p, i) => (
                            <button
                                key={p.key}
                                type="button"
                                className="b52c-col rounded-lg"
                                style={{ cursor: canZoom(i) ? "zoom-in" : onPick ? "pointer" : "crosshair" }}
                                aria-label={`${full(p.key)}: ${format(p.value)}${canZoom(i) ? ", zoom in" : ""}`}
                                onMouseEnter={() => setHover(i)}
                                onFocus={() => setHover(i)}
                                onClick={() => (canZoom(i) ? zoomIn(i) : onPick ? onPick(p) : setHover(i))}
                            />
                        ))}
                    </div>
                    {hoverCard}
                </div>
            )}
        </div>
    );
};

/** The old name: one series as bars. Kept so nothing breaks; it's the same chart. */
export const BarChart = TrendChart;

// ── Small pieces

/** A small glowing trend line, e.g. under a number tile. */
export const Sparkline: React.FC<{ values: number[]; color?: string; height?: number }> = ({ values, color = CHART.violet, height = 44 }) => {
    const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
    if (values.length < 2) return null;
    const mx = Math.max(...values);
    const mn = Math.min(...values);
    const pts = values.map((v, i) => [(i * 100) / (values.length - 1), 4 + (height - 8) * (1 - (v - mn) / (mx - mn || 1))] as [number, number]);
    return (
        <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }} aria-hidden="true">
            <defs>
                <linearGradient id={`s${uid}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity=".4" />
                    <stop offset="100%" stopColor={color} stopOpacity="0" />
                </linearGradient>
            </defs>
            <path className="b52c-fade" d={areaPath(pts, height)} fill={`url(#s${uid})`} />
            <path className="b52c-draw" pathLength={1} d={smoothPath(pts)} fill="none" stroke={color} strokeWidth={2.2} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
        </svg>
    );
};

export interface Slice {
    label: string;
    value: number;
    color: string;
}

/** A glowing ring: hover or tap a row to bring its slice forward. */
export const Donut: React.FC<{ slices: Slice[]; format?: (n: number) => string; size?: number; centerNote?: (s: Slice, pct: number) => string }> = ({ slices, format = String, size = 220, centerNote }) => {
    const [on, setOn] = useState<number | null>(null);
    const arcs = useMemo(() => donutArcs(slices.map(s => s.value)), [slices]);
    const focus = on ?? slices.reduce((b, s, i) => (s.value > slices[b].value ? i : b), 0);
    const shown = useCountUp(slices[focus]?.value ?? 0, 700);
    if (isEmpty(slices)) return <div className="py-10 text-center text-sm text-gray-500">Nothing yet.</div>;
    const r = size * 0.37;
    return (
        <div className="flex flex-col gap-4">
            <div className="relative self-center" style={{ width: size, height: size }}>
                <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} style={{ transform: "rotate(-90deg)" }} role="img" aria-label={slices.map((s, i) => `${s.label} ${Math.round(arcs[i].pct)}%`).join(", ")}>
                    <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1a1d2c" strokeWidth={22} />
                    {slices.map((s, i) => (
                        <circle
                            key={s.label}
                            className="b52c-seg"
                            cx={size / 2}
                            cy={size / 2}
                            r={r}
                            fill="none"
                            stroke={s.color}
                            strokeWidth={focus === i && hasValue(on) ? 30 : 22}
                            pathLength={100}
                            strokeDasharray={arcs[i].dash}
                            strokeDashoffset={arcs[i].offset}
                            style={{ animationDelay: `${0.1 + i * 0.12}s`, filter: `drop-shadow(0 0 6px ${s.color}99)`, transition: "stroke-width .2s" }}
                        />
                    ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 text-center">
                    <div className="text-xs text-gray-400">{slices[focus].label}</div>
                    <div className="b52c-num text-[28px] font-bold" style={{ color: slices[focus].color }}>
                        {format(shown)}
                    </div>
                    <div className="text-xs text-gray-500">{centerNote ? centerNote(slices[focus], arcs[focus].pct) : `${Math.round(arcs[focus].pct)}%`}</div>
                </div>
            </div>
            <div className="flex flex-col gap-1">
                {slices.map((s, i) => (
                    <button
                        key={s.label}
                        type="button"
                        onMouseEnter={() => setOn(i)}
                        onFocus={() => setOn(i)}
                        onClick={() => setOn(i)}
                        onMouseLeave={() => setOn(null)}
                        className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm ${on === i ? "bg-violet-500/10" : "hover:bg-white/[.03]"}`}
                    >
                        <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color, boxShadow: `0 0 10px ${s.color}99` }} />
                        <span className="flex-1 text-gray-200">{s.label}</span>
                        <span className="b52c-num font-semibold text-white">{format(s.value)}</span>
                        <span className="w-10 text-right text-gray-500">{Math.round(arcs[i].pct)}%</span>
                    </button>
                ))}
            </div>
        </div>
    );
};

/** A speedometer arc that sweeps up to the score, red → amber → green. */
export const Gauge: React.FC<{ value: number; max?: number; grade?: string; gradeColor?: string; sub?: string }> = ({ value, max = 100, grade, gradeColor = CHART.amber, sub }) => {
    const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
    const shown = useCountUp(value);
    const pct = Math.max(0, Math.min(100, (value / max) * 100));
    return (
        <div className="relative mx-auto" style={{ width: 240, height: 140 }}>
            <svg viewBox="0 0 240 140" width={240} height={140} role="img" aria-label={`${value} out of ${max}${grade ? `, grade ${grade}` : ""}`}>
                <defs>
                    <linearGradient id={`gg${uid}`} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor={CHART.rose} />
                        <stop offset="45%" stopColor={CHART.amber} />
                        <stop offset="100%" stopColor={CHART.green} />
                    </linearGradient>
                </defs>
                <path d="M 20 125 A 100 100 0 0 1 220 125" fill="none" stroke="#1a1d2c" strokeWidth={18} strokeLinecap="round" />
                <path className="b52c-seg" d="M 20 125 A 100 100 0 0 1 220 125" fill="none" stroke={`url(#gg${uid})`} strokeWidth={18} strokeLinecap="round" pathLength={100} strokeDasharray={`${pct} 100`} style={{ filter: "drop-shadow(0 0 8px rgba(251,191,36,.45))" }} />
            </svg>
            <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
                <div className="flex items-baseline gap-1.5">
                    <span className="b52c-num text-[44px] font-bold leading-none text-white">{Math.round(shown)}</span>
                    {grade && (
                        <span className="b52c-num text-[22px] font-bold" style={{ color: gradeColor }}>
                            {grade}
                        </span>
                    )}
                </div>
                <div className="mt-1 text-xs text-gray-500">{sub ?? `out of ${max}`}</div>
            </div>
        </div>
    );
};

/** Busy-ness by row and column (weekday × hour): brighter is busier, and the busiest cell pulses. */
export const HeatGrid: React.FC<{ grid: number[][]; rows: string[]; cols?: string[]; cellTitle?: (row: number, col: number, v: number) => string }> = ({ grid, rows, cols, cellTitle }) => {
    const peak = peakCell(grid);
    const max = peak?.value ?? 0;
    const colCount = grid[0]?.length ?? 24;
    const colLabels = cols ?? Array.from({ length: colCount }, (_, c) => (c % 3 === 0 ? String(c) : ""));
    return (
        <div className="flex flex-col gap-3">
            {peak && (
                <div className="inline-flex items-center gap-2 self-start rounded-full border border-fuchsia-400/40 bg-fuchsia-500/10 px-3 py-1 text-[13px] font-semibold text-fuchsia-200">
                    <span className="b52c-pulse h-2 w-2 rounded-full bg-fuchsia-400" />
                    Peak: {rows[peak.row]} {colCount === 24 ? hourLabel(peak.col) : colLabels[peak.col]}
                </div>
            )}
            <div className="overflow-x-auto">
                <div className="flex min-w-[520px] flex-col gap-1">
                    <div className="grid gap-[3px] text-[10px] text-gray-500" style={{ gridTemplateColumns: `36px repeat(${colCount}, minmax(0, 1fr))` }}>
                        <span />
                        {colLabels.map((c, i) => (
                            <span key={i} className="text-center">
                                {c}
                            </span>
                        ))}
                    </div>
                    {grid.map((r, ri) => (
                        <div key={ri} className="grid items-center gap-[3px]" style={{ gridTemplateColumns: `36px repeat(${colCount}, minmax(0, 1fr))` }}>
                            <span className="text-[11px] text-gray-400">{rows[ri]}</span>
                            {r.map((v, ci) => {
                                const isPeak = peak && peak.row === ri && peak.col === ci;
                                return (
                                    <span
                                        key={ci}
                                        title={cellTitle?.(ri, ci, v)}
                                        className={`h-[18px] rounded ${isPeak ? "b52c-pulse" : ""}`}
                                        style={{ background: isPeak ? CHART.magenta : `rgba(167,139,250,${(0.06 + 0.9 * (max ? v / max : 0)).toFixed(2)})` }}
                                    />
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

/** A rounded share strip, e.g. network fee by game type. */
export const ShareBar: React.FC<{ parts: Slice[]; format?: (n: number) => string }> = ({ parts, format = String }) => {
    const total = parts.reduce((n, p) => n + Math.max(0, p.value), 0) || 1;
    const shown = parts.filter(p => p.value > 0);
    return (
        <div className="flex flex-col gap-2.5">
            <div className="flex h-2.5 gap-[3px] overflow-hidden rounded-full bg-[#1a1d2c]">
                {shown.map(p => (
                    <div key={p.label} className="rounded-full" style={{ width: `${(p.value / total) * 100}%`, background: `linear-gradient(90deg, ${p.color}aa, ${p.color})`, boxShadow: `0 0 10px ${p.color}55` }} title={`${p.label}: ${format(p.value)}`} />
                ))}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-gray-400">
                {parts.map(p => (
                    <span key={p.label} className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full" style={{ background: p.color, boxShadow: `0 0 8px ${p.color}` }} />
                        {p.label} <b className="b52c-num font-semibold text-white">{format(p.value)}</b>
                        {!format(p.value).endsWith("%") && <span className="text-gray-500">{((Math.max(0, p.value) / total) * 100).toFixed(0)}%</span>}
                    </span>
                ))}
            </div>
        </div>
    );
};

/** A glowing progress bar: syncing, filling, paying out. */
export const ProgressBar: React.FC<{ value: number; max?: number; label?: string; tone?: "violet" | "green" | "amber" }> = ({ value, max = 100, label, tone = "violet" }) => {
    const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
    const fill = tone === "green" ? `linear-gradient(90deg, #059669, ${CHART.green})` : tone === "amber" ? `linear-gradient(90deg, #d97706, ${CHART.amber})` : "linear-gradient(90deg, #7c3aed, #e879f9)";
    return (
        <div className="flex flex-col gap-1.5">
            {label && (
                <div className="flex justify-between text-xs text-gray-400">
                    <span>{label}</span>
                    <span className="b52c-num font-semibold text-white">{pct.toFixed(pct < 10 && pct > 0 ? 1 : 0)}%</span>
                </div>
            )}
            <div className="h-2 overflow-hidden rounded-full bg-[#1a1d2c]" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: fill, boxShadow: "0 0 12px rgba(192,38,211,.45)" }} />
            </div>
        </div>
    );
};
