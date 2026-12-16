import { useEffect, useState } from "react";
import { findFeltLogoRect, logoCentre } from "../../utils/miniReplay";

/**
 * Mini replay (ui#1033): where the felt logo's middle is on screen, so the
 * replay controls can sit right over it. Rechecked every half second while
 * active (the table lays itself out after load and on resize).
 *
 * @param active - true on the mini replay page
 */
export function useFeltLogoCentre(active: boolean): { x: number; y: number } | null {
    const [centre, setCentre] = useState<{ x: number; y: number } | null>(null);

    useEffect(() => {
        if (!active) return;
        const measure = () =>
            setCentre(prev => {
                const next = logoCentre(findFeltLogoRect(document));
                return prev?.x === next?.x && prev?.y === next?.y ? prev : next;
            });
        measure();
        const timer = window.setInterval(measure, 500);
        return () => window.clearInterval(timer);
    }, [active]);

    return centre;
}
