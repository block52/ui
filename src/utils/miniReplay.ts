import { hasValue } from "@block52/ui-sdk/helpers";
import { REPLAY_SPEEDS } from "@block52/poker-ui-core/utils/replayTimeline";
import { buildHandShareUrl } from "./handReplay";

/**
 * Mini replay (ui#1033): a hand's replay shown in a small window on the live
 * table. It is the normal replay page (`?hand=N`) in a frame, with `mini=1`
 * telling that page to drop its top bar and keep the controls hidden until the
 * pointer is over it.
 */
export const MINI_REPLAY_PARAM = "mini";

/** Whether this page is the replay inside the mini window. */
export const isMiniReplay = (search: string): boolean => new URLSearchParams(search).get(MINI_REPLAY_PARAM) === "1";

/** The address the mini window loads for a hand. */
export const buildMiniReplayUrl = (origin: string, tableId: string, handNumber: number): string =>
    `${buildHandShareUrl(origin, tableId, handNumber)}&${MINI_REPLAY_PARAM}=1`;

/**
 * The replay page is laid out at a desktop size and scaled down into the mini
 * window, so it keeps the desktop table rather than switching to the phone one.
 */
export const MINI_REPLAY_PAGE = { width: 1200, height: 750 } as const;

/** How far to scale the page so it fills a window `width` px wide. */
/**
 * The part of the framed page the mini window shows: the table and the replay
 * controls, without the empty edges around them, so the table reads bigger.
 */
export const MINI_REPLAY_CROP = { x: 220, y: 8, width: 760, height: 592 } as const;

/** How to fit the cropped replay page into a mini window `width` px wide. */
export const miniReplayFrame = (width: number): { scale: number; height: number; transform: string } => {
    const scale = width > 0 ? width / MINI_REPLAY_CROP.width : 0;
    return {
        scale,
        height: Math.round(MINI_REPLAY_CROP.height * scale),
        transform: `translate(${-MINI_REPLAY_CROP.x * scale}px, ${-MINI_REPLAY_CROP.y * scale}px) scale(${scale})`
    };
};

/** The fast-motion button: the next replay speed, back to the slowest after the fastest. */
export const nextReplaySpeed = (speed: number): number => {
    const at = REPLAY_SPEEDS.indexOf(speed);
    return REPLAY_SPEEDS[(at + 1) % REPLAY_SPEEDS.length];
};

/** Where the controls centre, in the order to look for it: the felt itself (the middle of the table, Dan 12-07),
 *  then each skin's wordmark, then the logo layer. */
export const MINI_REPLAY_LOGO_SELECTORS = ["[data-part=\"felt\"]", ".fs-wordmark", ".bb-wordmark", ".cc-wordmark", ".table-logo"] as const;

/** The felt logo's box on screen: the first of MINI_REPLAY_LOGO_SELECTORS that is drawn. */
export const findFeltLogoRect = (doc: Document): DOMRect | undefined =>
    MINI_REPLAY_LOGO_SELECTORS.map(selector => doc.querySelector(selector)?.getBoundingClientRect()).find(rect => hasValue(rect) && rect.width > 0);

/** Where the mini replay's controls go: the middle of the felt logo, or nowhere if it isn't drawn. */
export const logoCentre = (rect: { left: number; top: number; width: number; height: number } | undefined): { x: number; y: number } | null =>
    rect && rect.width > 0 && rect.height > 0 ? { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) } : null;

/** Marks the page as the mini replay before React renders, so even the loading screen has no background. */
export const markMiniReplayDocument = (doc: Document, search: string): void => {
    if (isMiniReplay(search)) doc.documentElement.dataset.miniReplay = "1";
};

/**
 * Whether the last-pot winner banner (ui#848) may roll. Always at a live table.
 * In a replay only once playback is on the hand's last step: the replay loads the
 * hand's final state first and the mini replay then plays from the deal, so
 * without this the banner would give the result away before the cards are dealt.
 */
export const winnerBannerAllowed = (isReplay: boolean, stepCount: number, position: number): boolean => !isReplay || (stepCount > 0 && position >= stepCount - 1);
