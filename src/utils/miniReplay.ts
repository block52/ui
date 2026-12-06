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
export const MINI_REPLAY_CROP = { x: 200, y: 30, width: 800, height: 720 } as const;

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
