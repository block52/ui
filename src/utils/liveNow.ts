import type { GameWithFormat } from "./convertUtils";

/**
 * "Live now" in the lobby (Dan, 12-08): only tables where cards were played in the
 * last few minutes. The chain's list keeps players seated on finished sit & gos,
 * tournaments and abandoned tables for ever, so adding up `currentPlayers` over
 * every listed table counted months-old games as people playing now.
 */
export const LIVE_WINDOW_MS = 10 * 60_000;

/** A table quiet for this long is treated as finished and not read again until its seats change. */
export const DEAD_AFTER_MS = 60 * 60_000;

/** The time of the table's latest action (epoch ms) from its public game state JSON; 0 when it has none. */
export const lastActionMs = (gameStateJson: string): number => {
    try {
        const state = JSON.parse(gameStateJson) as { previousActions?: { timestamp?: number | string }[] };
        return (state.previousActions ?? []).reduce((latest, a) => Math.max(latest, Number(a.timestamp) || 0), 0);
    } catch {
        return 0;
    }
};

/** Tables worth reading: someone is seated. */
export const liveCandidates = <T extends Pick<GameWithFormat, "currentPlayers">>(games: T[]): T[] => games.filter(g => g.currentPlayers > 0);

/** The key a table's last read is kept under; a seat change (new `updatedAt`) makes it read again. */
export const liveKey = (g: Pick<GameWithFormat, "gameId" | "updatedAt">): string => `${g.gameId}|${g.updatedAt ?? ""}`;

/** Tables and players in play right now, from each table's latest action time. */
export const liveTotals = (
    games: Pick<GameWithFormat, "gameId" | "updatedAt" | "currentPlayers">[],
    lastAction: ReadonlyMap<string, number>,
    nowMs: number
): { tables: number; players: number } =>
    liveCandidates(games).reduce(
        (acc, g) => {
            const at = lastAction.get(liveKey(g)) ?? 0;
            return nowMs - at <= LIVE_WINDOW_MS ? { tables: acc.tables + 1, players: acc.players + g.currentPlayers } : acc;
        },
        { tables: 0, players: 0 }
    );
