import type { BeltBox, BeltLogo, BeltTable } from "./winnerBelt";

/**
 * Every selector the winner belt reads from the table, in one place, so a renamed
 * part breaks here (and in measureTable.test.ts) rather than silently.
 */
export const TABLE_PARTS = {
    felt: '[data-part="felt"]',
    board: '[data-part="board-column"]',
    seats: '[data-part="seat"], [data-part="hero-seat"]',
    /** The Flagship felt's Block52 wordmark (landscape). */
    wordmark: ".fs-logo .fs-wordmark",
    /** The Flagship felt's "52" mark (upright phone). */
    mark: ".fs-logo .fs-mark"
} as const;

/** The table as the belt sees it: the logo element (it steps aside while its stand-in rides) and the boxes. */
export interface MeasuredTable extends BeltTable {
    logoKind: BeltLogo;
    logoElement: HTMLElement;
}

const box = (r: DOMRect): BeltBox => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });

const isShown = (r: DOMRect): boolean => r.width > 0 && r.height > 0;

/** The felt logo on screen, if any: the wordmark (landscape) or the mark (upright phone). */
export function findFeltLogo(doc: Document): { kind: BeltLogo; element: HTMLElement } | null {
    for (const kind of ["wordmark", "mark"] as const) {
        const element = doc.querySelector<HTMLElement>(TABLE_PARTS[kind]);
        if (element && isShown(element.getBoundingClientRect())) return { kind, element };
    }
    return null;
}

/**
 * Reads the Flagship table once, when a pot is won: the felt, the community cards,
 * every seat and the felt logo. Null when the Flagship logo isn't on screen (other
 * looks, or the table isn't up), which means no belt.
 */
export function measureTable(doc: Document): MeasuredTable | null {
    const logo = findFeltLogo(doc);
    if (!logo) return null;
    const logoRect = logo.element.getBoundingClientRect();
    const feltEl = doc.querySelector<HTMLElement>(TABLE_PARTS.felt);
    const boardEl = doc.querySelector<HTMLElement>(TABLE_PARTS.board);
    const boardRect = boardEl?.getBoundingClientRect();
    return {
        logoKind: logo.kind,
        logoElement: logo.element,
        logo: box(logoRect),
        felt: box(feltEl ? feltEl.getBoundingClientRect() : logoRect),
        board: boardRect && isShown(boardRect) ? box(boardRect) : null,
        seats: Array.from(doc.querySelectorAll(TABLE_PARTS.seats), el => box(el.getBoundingClientRect()))
    };
}

/** An item's centre along the belt strip (px from the strip's left edge). */
export function itemCentre(el: HTMLElement): number {
    return el.offsetLeft + el.offsetWidth / 2;
}
