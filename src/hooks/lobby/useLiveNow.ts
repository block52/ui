import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isNullish } from "@block52/ui-sdk/helpers";
import { useCosmosApi } from "../../context/CosmosApiContext";
import type { GameWithFormat } from "../../utils/convertUtils";
import { DEAD_AFTER_MS, LIVE_WINDOW_MS, lastActionMs, liveCandidates, liveKey, liveTotals } from "../../utils/liveNow";

/** How often the lobby re-reads tables that might be in play. */
export const LIVE_NOW_POLL_MS = 60_000;
const PARALLEL = 6;

// Kept across lobby visits: a table quiet for an hour is not read again until its seats change.
const lastActionCache = new Map<string, number>();

/**
 * "Live now": tables with an action in the last 10 minutes and the players seated at them.
 * Reads each seated table's public state (a few at a time), every minute while the lobby is open.
 * `ready` is false until the first pass has finished.
 */
export interface LiveNow {
    tables: number;
    players: number;
    ready: boolean;
    /** Is this table being played right now? False for every table until the first pass lands. */
    isLive: (g: GameWithFormat) => boolean;
}

export const useLiveNow = (games: GameWithFormat[]): LiveNow => {
    const api = useCosmosApi();
    const [version, setVersion] = useState(0);
    const [ready, setReady] = useState(false);
    const [nowMs, setNowMs] = useState(() => Date.now());
    // The lobby hands over a new array every tick; only re-start when the seated tables change.
    const gamesRef = useRef(games);
    gamesRef.current = games;
    const seatedKey = useMemo(() => liveCandidates(games).map(liveKey).join(","), [games]);

    useEffect(() => {
        let stopped = false;
        const pass = async () => {
            const now = Date.now();
            const toRead = liveCandidates(gamesRef.current).filter(g => {
                const at = lastActionCache.get(liveKey(g));
                return isNullish(at) || now - at < DEAD_AFTER_MS;
            });
            for (let i = 0; i < toRead.length && !stopped; i += PARALLEL) {
                await Promise.all(
                    toRead.slice(i, i + PARALLEL).map(async g => {
                        try {
                            const data = (await api.getPublicGameState(g.gameId)) as { game_state?: string };
                            lastActionCache.set(liveKey(g), data.game_state ? lastActionMs(data.game_state) : 0);
                        } catch {
                            // Unreadable: leave it out of "live" this pass, try again next time.
                        }
                    })
                );
            }
            if (!stopped) {
                setNowMs(Date.now());
                setVersion(v => v + 1);
                setReady(true);
            }
        };
        void pass();
        const timer = window.setInterval(pass, LIVE_NOW_POLL_MS);
        return () => {
            stopped = true;
            window.clearInterval(timer);
        };
    }, [api, seatedKey]);

    const totals = useMemo(() => liveTotals(games, lastActionCache, nowMs), [games, nowMs, version]); // eslint-disable-line react-hooks/exhaustive-deps
    const isLive = useCallback(
        (g: GameWithFormat) => ready && nowMs - (lastActionCache.get(liveKey(g)) ?? 0) <= LIVE_WINDOW_MS,
        [ready, nowMs, version] // eslint-disable-line react-hooks/exhaustive-deps
    );
    return { ...totals, ready, isLive };
};
