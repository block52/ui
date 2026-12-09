import {
    BADBEAT_PORTRAIT_LIFT,
    BADBEAT_SIDE_COLUMN,
    calculateZoom,
    getTableTransform,
    FLAGSHIP_PORTRAIT_DIMS,
    FLAGSHIP_PORTRAIT_PADDING,
    FLAGSHIP_PORTRAIT_TOP_RESERVE,
    topReserve,
    getContentBounds,
    FLAGSHIP_BET_HALF_H,
    FLAGSHIP_BET_HALF_W,
    FLAGSHIP_SEAT_BOX,
    FLAGSHIP_YOUR_BOX,
    FLAGSHIP_YOUR_BOX_PORTRAIT,
    FLAGSHIP_BOTTOM_SEAT_BOX,
    bottomSeatBox,
    inwardNormal,
    keepBetInsideLine,
    outsideFeltLine,
    flagshipBoardKeepOut,
    STAGE_DIMS,
    clearLayoutCache,
    getLayoutPositions,
    getSeatPositions,
    getStageDims,
    getStageShape,
    holeCardSideFor,
    setStageShape,
    MAISON_DOCK_HEIGHT,
    MAISON_PORTRAIT_DOCK,
    MAISON_SIDE_COLUMN,
    CHIPCHAIR_COLUMN,
    CHIPCHAIR_DIMS,
    CHIPCHAIR_PORTRAIT_DOCK,
    chipChairSeats,
    threeTableCamera
} from "./stageGeometry";
import { BADBEAT_CAMERA, MAISON_CAMERA, badBeatScene } from "../utils/badBeatScene";

const setViewport = (width: number, height: number) => {
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
    Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: height });
};

describe("flagship stage shape", () => {
    afterEach(() => {
        setStageShape("standard");
        clearLayoutCache();
    });

    it("reports whether the shape changed", () => {
        expect(getStageShape()).toBe("standard");
        expect(setStageShape("flagship")).toBe(true);
        expect(setStageShape("flagship")).toBe(false);
        expect(getStageShape()).toBe("flagship");
    });

    it("uses the wide oval felt on phones in portrait only", () => {
        setViewport(390, 844);
        expect(getStageDims()).toBe(STAGE_DIMS.portrait);
        setStageShape("flagship");
        expect(getStageDims()).toBe(FLAGSHIP_PORTRAIT_DIMS);
        setViewport(1920, 1080);
        expect(getStageDims()).toBe(STAGE_DIMS.landscape);
    });

    it("keeps you at the bottom centre of the oval and every seat near its rim", () => {
        setViewport(390, 844);
        setStageShape("flagship");
        const { tableWidth, tableHeight } = FLAGSHIP_PORTRAIT_DIMS;
        for (const size of [2, 4, 6, 9] as const) {
            const seats = getSeatPositions(size);
            expect(seats).toHaveLength(size);
            expect(parseFloat(seats[0].left)).toBe(tableWidth / 2);
            expect(parseFloat(seats[0].top)).toBeGreaterThan(tableHeight - 20);
            seats.forEach(s => {
                expect(parseFloat(s.left)).toBeGreaterThanOrEqual(-120);
                expect(parseFloat(s.left)).toBeLessThanOrEqual(tableWidth + 120);
            });
        }
    });

    it("leaves room either side of the flagship phone table", () => {
        setViewport(390, 844);
        const standard = getContentBounds(6);
        setStageShape("flagship");
        const flagship = getContentBounds(6);
        expect(flagship.width).toBeGreaterThan(FLAGSHIP_PORTRAIT_DIMS.tableWidth + 2 * FLAGSHIP_PORTRAIT_PADDING.x - 120);
        expect(flagship.width).not.toBe(standard.width);
    });

    it("fits the flagship phone table below the top bar and its tools", () => {
        setViewport(390, 844);
        setStageShape("flagship");
        clearLayoutCache();
        expect(topReserve()).toBe(FLAGSHIP_PORTRAIT_TOP_RESERVE);
        const t = getTableTransform(calculateZoom(6, 390, 790), 6, 390, 790);
        const zoom = parseFloat(/scale\(([\d.]+)\)/.exec(t)![1]);
        const ty = parseFloat(/translate\([^,]+,\s*(-?[\d.]+)px\)/.exec(t)![1]);
        const bounds = getContentBounds(6);
        // the top of the seat ring (with its padding) starts under the reserved strip
        expect(ty + (bounds.centerY - bounds.height / 2) * zoom).toBeGreaterThanOrEqual(FLAGSHIP_PORTRAIT_TOP_RESERVE - 0.5);
        // the side seats stay on screen
        expect(bounds.width * zoom).toBeLessThanOrEqual(390 + 0.5);
    });

    it("reserves no top strip off the phone or on the other skins", () => {
        setViewport(1440, 900);
        setStageShape("flagship");
        expect(topReserve()).toBe(0);
        setViewport(390, 844);
        for (const shape of ["standard", "badbeat", "maison", "chipchair"] as const) {
            setStageShape(shape);
            expect(topReserve()).toBe(0);
        }
    });

    it("spaces the flagship seats evenly, mirrored left to right", () => {
        setViewport(1920, 1080);
        setStageShape("flagship");
        const seats = getSeatPositions(9).map(p => [parseFloat(p.left), parseFloat(p.top)]);
        // seat k and seat 9-k mirror each other across the centre line
        for (let k = 1; k <= 4; k++) {
            expect(seats[k][0] + seats[9 - k][0]).toBeCloseTo(seats[0][0] * 2, 0);
            expect(seats[k][1]).toBeCloseTo(seats[9 - k][1], 0);
        }
    });

    it("caches layouts per shape", () => {
        setViewport(390, 844);
        const standard = getLayoutPositions(6, "mobile-portrait");
        setStageShape("flagship");
        const flagship = getLayoutPositions(6, "mobile-portrait");
        expect(flagship).not.toBe(standard);
        expect(flagship.players[1].left).not.toBe(standard.players[1].left);
    });
});

describe("holeCardSideFor", () => {
    it("pushes cards away from the felt", () => {
        expect(holeCardSideFor("10px", 620)).toBe("left");
        expect(holeCardSideFor("600px", 620)).toBe("right");
        expect(holeCardSideFor("310px", 620)).toBe("up");
        expect(holeCardSideFor("330px", 620)).toBe("up");
    });
});

describe("flagship bets", () => {
    type Rect = { x0: number; x1: number; y0: number; y1: number; what: string };
    const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

    const layout = (width: number, height: number, size: 2 | 4 | 6 | 9, heroSeated = true) => {
        setViewport(width, height);
        setStageShape("flagship");
        clearLayoutCache();
        const mode = width > height ? "desktop" : "mobile-portrait";
        const { players, chips } = getLayoutPositions(size, mode, heroSeated);
        const { tableWidth, tableHeight } = getStageDims();
        return { players, chips, tableWidth, tableHeight };
    };

    it("puts every bet straight out in front of its player, clear of every bet, every seat and the board", () => {
        for (const [w, h] of [[1920, 1080], [390, 844]]) {
            for (const size of [2, 4, 6, 9] as const) {
                const { players, chips, tableWidth, tableHeight } = layout(w, h, size);
                const seatRects: Rect[] = players.map((p, i) => {
                    const x = parseFloat(p.left);
                    const y = parseFloat(p.top);
                    const box = i === 0 ? (w > h ? FLAGSHIP_YOUR_BOX : FLAGSHIP_YOUR_BOX_PORTRAIT) : FLAGSHIP_SEAT_BOX;
                    return { x0: x - box.halfW, x1: x + box.halfW, y0: y - box.up, y1: y + box.down, what: `seat ${i + 1}` };
                });
                const betRects: Rect[] = chips.map((c, i) => {
                    const x = parseFloat(c.left);
                    const y = parseFloat(c.top ?? "");
                    return { x0: x - FLAGSHIP_BET_HALF_W, x1: x + FLAGSHIP_BET_HALF_W, y0: y - FLAGSHIP_BET_HALF_H, y1: y + FLAGSHIP_BET_HALF_H, what: `bet ${i + 1}` };
                });
                const k = flagshipBoardKeepOut(tableWidth, tableHeight);
                const board: Rect = { x0: k.x - k.hw, x1: k.x + k.hw, y0: k.y - k.hy, y1: k.y + k.hy, what: "board" };
                const where = `${w}x${h} ${size}-max`;
                betRects.forEach((b, i) => {
                    seatRects.forEach(s => expect(`${where} ${b.what} on ${s.what}: ${overlaps(b, s)}`).toBe(`${where} ${b.what} on ${s.what}: false`));
                    betRects.forEach((o, j) => {
                        if (j > i) expect(`${where} ${b.what} on ${o.what}: ${overlaps(b, o)}`).toBe(`${where} ${b.what} on ${o.what}: false`);
                    });
                    expect(`${where} ${b.what} on board: ${overlaps(b, board)}`).toBe(`${where} ${b.what} on board: false`);
                    // in front of its own player: closer to the middle of the felt than the seat is
                    const sx = parseFloat(players[i].left) - tableWidth / 2;
                    const sy = parseFloat(players[i].top) - tableHeight / 2;
                    const bx = (b.x0 + b.x1) / 2 - tableWidth / 2;
                    const by = (b.y0 + b.y1) / 2 - tableHeight / 2;
                    expect(Math.hypot(bx, by)).toBeLessThan(Math.hypot(sx, sy));
                });
            }
        }
    });

    it("leaves a clear gap above your bigger phone cards", () => {
        const { players, chips } = layout(390, 844, 9);
        expect(parseFloat(players[0].top) - parseFloat(chips[0].top ?? "")).toBeGreaterThanOrEqual(FLAGSHIP_YOUR_BOX_PORTRAIT.up);
    });

    it("sends your bet straight up from your seat", () => {
        const { players, chips } = layout(1920, 1080, 9);
        expect(parseFloat(chips[0].left)).toBeCloseTo(parseFloat(players[0].left), 0);
        expect(parseFloat(chips[0].top ?? "")).toBeLessThan(parseFloat(players[0].top) - FLAGSHIP_YOUR_BOX.up);
    });

    it("picks the bottom seat's box: your big cards when you sit, his small cards when you watch", () => {
        expect(bottomSeatBox(false, true)).toBe(FLAGSHIP_YOUR_BOX);
        expect(bottomSeatBox(false, false)).toBe(FLAGSHIP_BOTTOM_SEAT_BOX);
        expect(bottomSeatBox(true, true)).toBe(FLAGSHIP_YOUR_BOX_PORTRAIT);
        expect(bottomSeatBox(true, false)).toBe(FLAGSHIP_YOUR_BOX_PORTRAIT);
        expect(FLAGSHIP_BOTTOM_SEAT_BOX.up).toBeLessThan(FLAGSHIP_YOUR_BOX.up);
    });

    it("while you watch, the bottom seat's bet sits lower, just clear of his own cards", () => {
        for (const size of [2, 4, 6, 9] as const) {
            const seated = layout(1920, 1080, size, true);
            const watching = layout(1920, 1080, size, false);
            const seatY = parseFloat(watching.players[0].top);
            const watchBetY = parseFloat(watching.chips[0].top ?? "");
            expect(parseFloat(watching.chips[0].left)).toBeCloseTo(parseFloat(watching.players[0].left), 0);
            expect(watchBetY).toBeGreaterThan(parseFloat(seated.chips[0].top ?? ""));
            expect(seatY - watchBetY).toBeGreaterThanOrEqual(FLAGSHIP_BOTTOM_SEAT_BOX.up + FLAGSHIP_BET_HALF_H);
            // every other seat's bet is the same either way
            watching.chips.slice(1).forEach((c, i) => {
                expect(c.left).toBe(seated.chips[i + 1].left);
                expect(c.top).toBe(seated.chips[i + 1].top);
            });
        }
    });

    it("keeps your phone bet where it was whether you sit or watch", () => {
        const seated = layout(390, 844, 9, true);
        const watching = layout(390, 844, 9, false);
        expect(watching.chips[0]).toEqual(seated.chips[0]);
    });

    it("caches the sitting and watching layouts apart", () => {
        setViewport(1920, 1080);
        setStageShape("flagship");
        clearLayoutCache();
        const seated = getLayoutPositions(9, "desktop", true);
        const watching = getLayoutPositions(9, "desktop", false);
        expect(watching).not.toBe(seated);
        expect(getLayoutPositions(9, "desktop", false)).toBe(watching);
        expect(getLayoutPositions(9, "desktop")).toBe(seated);
    });

    it("points straight across on the sides and at the end's centre on the round ends", () => {
        expect(inwardNormal(500, 0, 1000, 500)).toEqual([0, 1]);
        expect(inwardNormal(500, 500, 1000, 500)).toEqual([0, -1]);
        const [nx, ny] = inwardNormal(0, 250, 1000, 500);
        expect(nx).toBeCloseTo(1);
        expect(ny).toBeCloseTo(0);
        expect(inwardNormal(0, 400, 500, 1000)).toEqual([1, 0]);
    });
});

describe("Bad Beat stage shape", () => {
    afterEach(() => {
        setStageShape("standard");
        clearLayoutCache();
    });

    const parse = (t: string) => {
        const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([\d.]+)\)/.exec(t);
        if (!m) throw new Error(`unexpected transform ${t}`);
        return { tx: +m[1], ty: +m[2], zoom: +m[3] };
    };

    it("puts every plate and bet amount on the 3D table's projected points", () => {
        setViewport(1920, 1080);
        setStageShape("badbeat");
        clearLayoutCache();
        const { players, chips, seatAngles, boardCentre } = getLayoutPositions(9, "desktop");
        const { tableWidth, tableHeight } = getStageDims();
        const scene = badBeatScene(seatAngles!, tableWidth, tableHeight);
        players.forEach((p, i) => {
            expect(parseFloat(p.left)).toBeCloseTo(scene.screen.plates[i][0], 0);
            expect(parseFloat(p.top)).toBeCloseTo(scene.screen.plates[i][1], 0);
            expect(parseFloat(chips[i].top ?? "")).toBeCloseTo(scene.screen.betLabels[i][1], 0);
        });
        expect(parseFloat(boardCentre!.left)).toBeCloseTo(tableWidth / 2, 0);
        // you sit at the bottom, straight below the board
        expect(parseFloat(players[0].left)).toBeCloseTo(tableWidth / 2, 0);
        expect(parseFloat(players[0].top)).toBeGreaterThan(parseFloat(boardCentre!.top));
    });

    it("on a phone held sideways, sits the table left of the button column", () => {
        setViewport(844, 390);
        setStageShape("flagship");
        const flagship = parse(getTableTransform(calculateZoom(9, 844, 340), 9, 844, 340));
        setStageShape("badbeat");
        const badbeat = parse(getTableTransform(calculateZoom(9, 844, 340), 9, 844, 340));
        expect(badbeat.zoom).toBeGreaterThan(flagship.zoom);
        // the table's centre is left of the screen's centre, clear of the column
        const bounds = getContentBounds(9);
        expect(badbeat.tx + bounds.centerX * badbeat.zoom).toBeCloseTo((844 - BADBEAT_SIDE_COLUMN) / 2, 0);
    });

    it("on an upright phone, lifts the table into the gap under the top bar", () => {
        setViewport(390, 844);
        setStageShape("badbeat");
        clearLayoutCache();
        const t = parse(getTableTransform(calculateZoom(9, 390, 790), 9, 390, 790));
        const centre = t.ty + getContentBounds(9).centerY * t.zoom;
        expect(centre).toBeCloseTo((790 - 90) / 2 - BADBEAT_PORTRAIT_LIFT, 0);
    });
});

describe("Maison 52 stage shape", () => {
    const parse = (t: string) => {
        const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([\d.]+)\)/.exec(t);
        if (!m) throw new Error(`unexpected transform ${t}`);
        return { tx: +m[1], ty: +m[2], zoom: +m[3] };
    };
    afterEach(() => {
        setStageShape("standard");
        clearLayoutCache();
    });

    it("draws a 3D table with its own camera; flat shapes have none", () => {
        expect(threeTableCamera("maison")).toBe(MAISON_CAMERA);
        expect(threeTableCamera("badbeat")).toBe(BADBEAT_CAMERA);
        expect(threeTableCamera("flagship")).toBeNull();
    });

    it("on a big screen, centres the table above the dock bar", () => {
        setViewport(1920, 1080);
        setStageShape("maison");
        clearLayoutCache();
        const t = parse(getTableTransform(calculateZoom(9, 1920, 1000), 9, 1920, 1000));
        const centre = t.ty + getContentBounds(9).centerY * t.zoom;
        expect(centre).toBeCloseTo((1000 - MAISON_DOCK_HEIGHT) / 2, 0);
    });

    it("on a phone held sideways, sits the table left of the dock column", () => {
        setViewport(844, 390);
        setStageShape("maison");
        clearLayoutCache();
        const t = parse(getTableTransform(calculateZoom(9, 844, 340), 9, 844, 340));
        expect(t.tx + getContentBounds(9).centerX * t.zoom).toBeCloseTo((844 - MAISON_SIDE_COLUMN) / 2, 0);
    });

    it("on an upright phone, centres the table above the dock block", () => {
        setViewport(390, 844);
        setStageShape("maison");
        clearLayoutCache();
        const t = parse(getTableTransform(calculateZoom(9, 390, 790), 9, 390, 790));
        const centre = t.ty + getContentBounds(9).centerY * t.zoom;
        expect(centre).toBeCloseTo((790 - MAISON_PORTRAIT_DOCK) / 2, 0);
    });
});

describe("Chip and a Chair stage", () => {
    afterEach(() => {
        setStageShape("standard");
        clearLayoutCache();
    });
    const parse = (transform: string) => {
        const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*scale\(([-\d.]+)\)/.exec(transform);
        if (!m) throw new Error(`unexpected transform ${transform}`);
        return { tx: +m[1], ty: +m[2], zoom: +m[3] };
    };

    it("uses its round oval on every screen, the phone's table on a TV too", () => {
        setStageShape("chipchair");
        for (const [w, h] of [[390, 844], [844, 390], [1440, 900], [1920, 1080]]) {
            setViewport(w, h);
            expect(getStageDims()).toBe(CHIPCHAIR_DIMS);
        }
    });

    it("seats everyone evenly round the oval, you at the bottom centre", () => {
        const d = CHIPCHAIR_DIMS;
        const seats = chipChairSeats(9);
        expect(seats).toHaveLength(9);
        expect(seats[0][0]).toBeCloseTo(d.centerX, 0);
        expect(seats[0][1]).toBeGreaterThan(d.centerY + d.tableHeight / 2);
        seats.forEach(([x, y]) => {
            const r = ((x - d.centerX) / (d.tableWidth / 2)) ** 2 + ((y - d.centerY) / (d.tableHeight / 2)) ** 2;
            expect(r).toBeGreaterThan(1);
            expect(r).toBeLessThan(1.4);
        });
    });

    it("on a big screen, sits the table left of the column", () => {
        setViewport(1920, 1080);
        setStageShape("chipchair");
        clearLayoutCache();
        const t = parse(getTableTransform(calculateZoom(9, 1920, 1000), 9, 1920, 1000));
        expect(t.tx + getContentBounds(9).centerX * t.zoom).toBeCloseTo((1920 - CHIPCHAIR_COLUMN.desktop) / 2, 0);
    });

    it("on a phone held sideways, sits the table left of the narrower column", () => {
        setViewport(844, 390);
        setStageShape("chipchair");
        clearLayoutCache();
        const t = parse(getTableTransform(calculateZoom(9, 844, 340), 9, 844, 340));
        expect(t.tx + getContentBounds(9).centerX * t.zoom).toBeCloseTo((844 - CHIPCHAIR_COLUMN.phone) / 2, 0);
    });

    it("on an upright phone, centres the table above the You bar and buttons", () => {
        setViewport(390, 844);
        setStageShape("chipchair");
        clearLayoutCache();
        const t = parse(getTableTransform(calculateZoom(9, 390, 790), 9, 390, 790));
        expect(t.ty + getContentBounds(9).centerY * t.zoom).toBeCloseTo((790 - CHIPCHAIR_PORTRAIT_DOCK) / 2, 0);
    });
});

describe("flagship bets stay inside the felt's inner line (Dan, 12-08)", () => {
    it("measures the stadium: inside is negative, outside positive", () => {
        expect(outsideFeltLine(500, 250, 1000, 500)).toBeLessThan(0);
        expect(outsideFeltLine(500, 40, 1000, 500)).toBeGreaterThan(0);
        expect(Math.round(outsideFeltLine(500, 60, 1000, 500))).toBe(0);
    });

    it("slides a bet that crosses the line in along its normal until the whole group is inside", () => {
        const [x, y] = keepBetInsideLine(500, 62, 0, 1, 1000, 500);
        expect(x).toBe(500);
        expect(outsideFeltLine(x, y - 16, 1000, 500)).toBeLessThanOrEqual(-8);
    });

    it("leaves a bet already inside where it is", () => {
        expect(keepBetInsideLine(500, 250, 0, 1, 1000, 500)).toEqual([500, 250]);
    });
});

describe("flagship: the top seat's bet sits halfway between his plate and the pot (Dan, 12-08)", () => {
    it("gives the top seat's bet even room above and below, on a 6-max desktop table", () => {
        setViewport(1440, 900);
        setStageShape("flagship");
        clearLayoutCache();
        const layout = getLayoutPositions(6, "desktop", false);
        const seat = parseFloat(layout.players[3].top ?? "0");
        const bet = parseFloat(layout.chips[3].top ?? "0");
        const plateBottom = seat + 70;
        const potTop = 250 - 102;
        const above = bet - FLAGSHIP_BET_HALF_H - plateBottom;
        const below = potTop - (bet + FLAGSHIP_BET_HALF_H);
        expect(above).toBeGreaterThanOrEqual(20);
        expect(Math.abs(above - below)).toBeLessThanOrEqual(2);
    });
});
