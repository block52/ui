import { findFeltLogo, measureTable } from "./measureTable";

/** Gives an element a box on screen (jsdom has no layout). */
function place(el: Element, left: number, top: number, width: number, height: number): void {
    el.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
}

/** A Flagship table as TableBoard and the seats render it. */
function flagshipTable(): void {
    document.body.innerHTML = `
        <div data-part="felt">
            <div data-part="board-column"></div>
            <div class="table-logo fs-logo"><span class="fs-wordmark"></span><img class="fs-mark" /></div>
        </div>
        <div data-part="seat"></div>
        <div data-part="hero-seat"></div>`;
    place(document.querySelector('[data-part="felt"]')!, 300, 200, 819, 500);
    place(document.querySelector('[data-part="board-column"]')!, 500, 300, 419, 180);
    place(document.querySelector(".fs-wordmark")!, 559.5, 518, 300, 64);
    place(document.querySelector(".fs-mark")!, 0, 0, 0, 0); // hidden in landscape
    place(document.querySelector('[data-part="seat"]')!, 100, 400, 80, 80);
    place(document.querySelector('[data-part="hero-seat"]')!, 650, 620, 120, 90);
}

describe("measureTable", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("reads the felt, board, seats and wordmark in one go", () => {
        flagshipTable();
        const table = measureTable(document);
        expect(table?.logoKind).toBe("wordmark");
        expect(table?.logo).toEqual({ left: 559.5, right: 859.5, top: 518, bottom: 582 });
        expect(table?.felt).toEqual({ left: 300, right: 1119, top: 200, bottom: 700 });
        expect(table?.board).toEqual({ left: 500, right: 919, top: 300, bottom: 480 });
        expect(table?.seats).toHaveLength(2);
    });

    it("finds the 52 mark on the upright phone table", () => {
        flagshipTable();
        place(document.querySelector(".fs-wordmark")!, 0, 0, 0, 0);
        place(document.querySelector(".fs-mark")!, 137.5, 440, 100, 100);
        expect(findFeltLogo(document)?.kind).toBe("mark");
        expect(measureTable(document)?.logoKind).toBe("mark");
    });

    it("leaves the board out when it isn't on screen", () => {
        flagshipTable();
        place(document.querySelector('[data-part="board-column"]')!, 0, 0, 0, 0);
        expect(measureTable(document)?.board).toBeNull();
    });

    it("is null without the Flagship logo (other looks): no belt", () => {
        document.body.innerHTML = '<div data-part="felt"></div>';
        expect(measureTable(document)).toBeNull();
        expect(findFeltLogo(document)).toBeNull();
    });
});
