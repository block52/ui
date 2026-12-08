import type React from "react";

/** Where the desktop side column sits: beside the chat pill, on its baseline (PlayerActionButtons `bottom-[38px]`; `gap-2` is 8px).
 *  The bottom row sits 38px up, not hard on the screen's bottom edge (Dan, 12-08). */
const SIDE_COLUMN_BOTTOM = 38;
const SIDE_COLUMN_GAP = 8;
/** The chat pill in the bottom-left corner: 38px up, 36px tall, then the 8px gap to the panel. */
const CHAT_PILL_BOTTOM = 38;
const CHAT_PILL_HEIGHT = 36;
const CHAT_PILL_GAP = 8;

/**
 * How far to lift the open chat panel so it sits just above the desktop side
 * column (waiting, sit-out, turn status), not over it. No column, no lift.
 */
export const chatLiftAboveSideColumn = (sideColumnHeight: number): number => {
    if (!(sideColumnHeight > 0)) return 0;
    const columnTop = SIDE_COLUMN_BOTTOM + sideColumnHeight + SIDE_COLUMN_GAP;
    return Math.max(0, Math.ceil(columnTop - (CHAT_PILL_BOTTOM + CHAT_PILL_HEIGHT + CHAT_PILL_GAP)));
};

/** The chat's CSS variables for the desktop bottom-left corner. */
export const chatCornerStyle = (sideColumnHeight: number): React.CSSProperties =>
    ({
        "--b52-chat-bottom": `${CHAT_PILL_BOTTOM}px`,
        "--b52-chat-lift": `${chatLiftAboveSideColumn(sideColumnHeight)}px`
    }) as React.CSSProperties;
