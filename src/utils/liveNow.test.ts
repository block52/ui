import { LIVE_WINDOW_MS, lastActionMs, liveKey, liveTotals } from "./liveNow";

const NOW = 1_800_000_000_000;
const t = (gameId: string, currentPlayers: number, updatedAt = "u1") => ({ gameId, currentPlayers, updatedAt });

describe("lastActionMs", () => {
    it("takes the latest action time", () => {
        expect(lastActionMs(JSON.stringify({ previousActions: [{ timestamp: 5 }, { timestamp: 9 }, { timestamp: 7 }] }))).toBe(9);
    });
    it("is 0 for a table with no actions or a bad state", () => {
        expect(lastActionMs(JSON.stringify({}))).toBe(0);
        expect(lastActionMs("not json")).toBe(0);
    });
});

describe("liveTotals", () => {
    it("counts only seated tables with an action in the last 10 minutes", () => {
        const games = [t("busy", 6), t("old", 9), t("empty", 0), t("unread", 3)];
        const last = new Map([
            [liveKey(games[0]), NOW - 60_000],
            [liveKey(games[1]), NOW - 90 * 24 * 3600_000],
            [liveKey(games[2]), NOW]
        ]);
        expect(liveTotals(games, last, NOW)).toEqual({ tables: 1, players: 6 });
    });
    it("reads a table again after its seats change", () => {
        const before = t("g", 2, "u1");
        const last = new Map([[liveKey(before), NOW - LIVE_WINDOW_MS - 1]]);
        expect(liveTotals([t("g", 3, "u2")], last, NOW)).toEqual({ tables: 0, players: 0 });
        last.set(liveKey(t("g", 3, "u2")), NOW);
        expect(liveTotals([t("g", 3, "u2")], last, NOW)).toEqual({ tables: 1, players: 3 });
    });
});

describe("groupStakeRows with isLive", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { groupStakeRows } = require("./lobbyLayout");
    it("counts players only at tables being played, but keeps taken seats out of the open count", () => {
        const base = { gameFormat: "cash", gameVariant: "texas-holdem", smallBlind: "1", bigBlind: "2", status: "", maxPlayers: 6 };
        const games = [
            { ...base, gameId: "live", currentPlayers: 4 },
            { ...base, gameId: "stale", currentPlayers: 5 }
        ];
        const [row] = groupStakeRows(games, (g: { gameId: string }) => g.gameId === "live");
        expect(row.seated).toBe(4);
        expect(row.sizes[0].inPlay).toBe(1);
        expect(row.open).toBe(3);
    });
});
