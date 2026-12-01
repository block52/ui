import { cashBlind } from "./blindsLabel";
import { convertUSDCToNumber } from "./numberUtils";

/**
 * The time check a club can show at its tables (setting rg.realityCheckMinutes): every N minutes seated, a reminder of
 * how long the player has been at the table and what they sat down with against what they have now.
 */

/** When the next time check is due, from when the player sat down. Null when the club turned it off. */
export const nextRealityCheck = (seatedAt: number, minutes: number, shown: number): number | null => (minutes > 0 ? seatedAt + (shown + 1) * minutes * 60_000 : null);

/** "45m", "1h", "2h 5m". */
export const playedFor = (ms: number): string => {
    const total = Math.max(0, Math.floor(ms / 60_000));
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (h === 0) return `${m}m`;
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
};

/** A cash stack (USDC micro-units) as people say it: "$10", "$8.10", "90c". */
export const stackDollars = (micro: string): string => cashBlind(String(convertUSDCToNumber(micro)));
