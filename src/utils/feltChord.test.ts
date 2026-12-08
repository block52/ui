import { stadiumClipPath, feltChord, holesClipPath } from "./feltChord";

// An 800 x 400 stadium: ends are half circles of radius 200 centred at x 300 and x 700, y 300.
const felt = { left: 100, top: 100, width: 800, height: 400, radius: 250 };

describe("feltChord", () => {
    it("spans the whole felt, less the inset, through the middle", () => {
        expect(feltChord(felt, 300, 300, 10)).toEqual({ left: 110, width: 780 });
    });

    it("narrows toward the top, following the rounded ends", () => {
        // Band edge 120 above the centre: half-chord sqrt(200^2 - 120^2) = 160.
        expect(feltChord(felt, 180, 200, 0)).toEqual({ left: 140, width: 720 });
    });

    it("measures at the band edge furthest from the centre, so its corners stay inside", () => {
        expect(feltChord(felt, 180, 420, 0)).toEqual({ left: 140, width: 720 });
    });

    it("keeps the straight sides when the radius is less than half the height", () => {
        expect(feltChord({ ...felt, radius: 100 }, 140, 160, 0)).toEqual({ left: 100 + 100 - 80, width: 760 });
    });

    it("follows the flat top between the rounded ends", () => {
        expect(feltChord(felt, 100, 110, 0)).toEqual({ left: 300, width: 400 });
    });

    it("is null when the band isn't wholly on the felt, or with no room left", () => {
        expect(feltChord(felt, 20, 60, 0)).toBeNull();
        expect(feltChord(felt, 99, 101, 0)).toBeNull();
        expect(feltChord(felt, 100, 110, 250)).toBeNull();
        expect(feltChord({ ...felt, width: 0 }, 290, 310, 0)).toBeNull();
    });
});

describe("stadiumClipPath", () => {
    it("draws the line's stadium in the track's coordinates", () => {
        expect(stadiumClipPath(600, -40, 300)).toBe('path("M 150 -40 H 450 A 150 150 0 0 1 450 260 H 150 A 150 150 0 0 1 150 -40 Z")');
    });
    it("keeps the ends round when the line is taller than it is wide", () => {
        expect(stadiumClipPath(100, 0, 200)).toBe('path("M 50 0 H 50 A 50 50 0 0 1 50 200 H 50 A 50 50 0 0 1 50 0 Z")');
    });
});

describe("holesClipPath", () => {
    it("is the whole window when no player is in the way", () => {
        expect(holesClipPath(600, 48, [])).toBe('path(evenodd, "M 0 0 H 600 V 48 H 0 Z")');
    });
    it("cuts out a box for each player in the way", () => {
        expect(holesClipPath(600, 48, [{ left: 10, top: -5, width: 90, height: 40 }, { left: 500, top: 0, width: 40.04, height: 40 }])).toBe(
            'path(evenodd, "M 0 0 H 600 V 48 H 0 Z M 10 -5 H 100 V 35 H 10 Z M 500 0 H 540 V 40 H 500 Z")'
        );
    });
    it("skips empty boxes", () => {
        expect(holesClipPath(100, 40, [{ left: 5, top: 5, width: 0, height: 10 }])).toBe('path(evenodd, "M 0 0 H 100 V 40 H 0 Z")');
    });
});
