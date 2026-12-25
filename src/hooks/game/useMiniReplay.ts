import { useEffect, useRef } from "react";

/**
 * Mini replay page (ui#1033): when this page is the replay framed in a live
 * table's mini window (`mini=1`), mark the document so the global CSS hides the
 * top bar and shows the replay controls only on hover, and start the hand
 * playing from the deal once its steps load (once, so a pause sticks).
 *
 * @param active - true on the mini replay page
 * @param stepCount - steps in the loaded timeline (0 while loading)
 * @param play - the transport's play (from the end it starts at the deal)
 */
export function useMiniReplay(active: boolean, stepCount: number, play: () => void): void {
    const started = useRef(false);

    useEffect(() => {
        if (!active) return;
        const root = document.documentElement;
        root.dataset.miniReplay = "1";
        return () => {
            delete root.dataset.miniReplay;
        };
    }, [active]);

    useEffect(() => {
        if (!active || started.current || stepCount <= 1) return;
        started.current = true;
        play();
    }, [active, stepCount, play]);
}
