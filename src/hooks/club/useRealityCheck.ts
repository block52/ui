import { useCallback, useEffect, useState } from "react";
import { hasContent, hasValue, isNullish } from "../../utils/guards";
import { nextRealityCheck } from "../../utils/realityCheck";

export interface RealityCheckState {
    open: boolean;
    seatedAt: number | null;
    startStack: string | null;
    dismiss: () => void;
}

/**
 * The club's time check (rg.realityCheckMinutes) for the player at this table: counts from when they sat down and opens
 * every N minutes until they leave. `stack` is the player's stack while seated, or null when they aren't.
 */
export const useRealityCheck = (minutes: number, stack: string | null): RealityCheckState => {
    const seated = hasContent(stack);
    const [seatedAt, setSeatedAt] = useState<number | null>(null);
    const [startStack, setStartStack] = useState<string | null>(null);
    const [shown, setShown] = useState(0);
    const [open, setOpen] = useState(false);

    // Sitting down starts the clock; leaving resets it.
    useEffect(() => {
        if (seated && isNullish(seatedAt)) {
            setSeatedAt(Date.now());
            setStartStack(stack);
            setShown(0);
        }
        if (!seated && hasValue(seatedAt)) {
            setSeatedAt(null);
            setStartStack(null);
            setOpen(false);
        }
    }, [seated, seatedAt, stack]);

    // One timer for the next check.
    useEffect(() => {
        if (isNullish(seatedAt) || open) return;
        const due = nextRealityCheck(seatedAt, minutes, shown);
        if (isNullish(due)) return;
        const timer = setTimeout(() => setOpen(true), Math.max(0, due - Date.now()));
        return () => clearTimeout(timer);
    }, [seatedAt, minutes, shown, open]);

    const dismiss = useCallback(() => {
        setOpen(false);
        setShown(n => n + 1);
    }, []);

    return { open, seatedAt, startStack, dismiss };
};
