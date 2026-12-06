import { useEffect, useState } from "react";

/**
 * Show a long list a piece at a time (ui#1035): `first` items at once, then
 * `step` more each animation frame until all `total` are in. Quick chat uses it
 * for its stickers, so the tab opens straight away instead of drawing every
 * sticker before it appears. Starts over each time `active` turns on.
 *
 * @param total - how many items there are
 * @param active - whether the list is on screen
 * @param first - how many to show straight away
 * @param step - how many more each frame
 */
export function useProgressiveCount(total: number, active: boolean, first: number, step = 1): number {
    const [count, setCount] = useState(() => Math.min(first, total));

    useEffect(() => {
        if (!active) {
            // Ready for next time: the first render after it turns on shows only `first`.
            setCount(Math.min(first, total));
            return;
        }
        let shown = Math.min(first, total);
        setCount(shown);
        let frame = 0;
        const grow = () => {
            shown = Math.min(shown + step, total);
            setCount(shown);
            if (shown < total) frame = requestAnimationFrame(grow);
        };
        if (shown < total) frame = requestAnimationFrame(grow);
        return () => cancelAnimationFrame(frame);
    }, [active, total, first, step]);

    return active ? count : Math.min(first, total);
}
