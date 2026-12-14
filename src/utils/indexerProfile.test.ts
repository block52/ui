import {
    sessionGameCounts,
    sessionsWhere,
    toPlayerProfile,
    toPlayerSession,
    type ProfileReply,
    type ProfileStatsRow,
    type SessionGameRow,
    type SessionRow
} from "./indexerProfile";

const statsRow = (over: Partial<ProfileStatsRow> = {}): ProfileStatsRow => ({
    player_address: "b521abc",
    total_hands: 2887,
    total_actions: 9000,
    total_buy_in: 119_000_000,
    total_cash_out: 60_270_000,
    net_profit: -58_730_000,
    vip_tier: "bronze",
    vip_points: 0,
    total_rake_contributed: 0,
    current_month_rake: 0,
    vpip: 5071,
    pfr: 436,
    aggression_factor: 37,
    wtsd: 661,
    won_at_showdown: 120,
    total_bets: 1143,
    total_raises: 328,
    total_calls: 3911,
    total_folds: 2954,
    total_checks: 3396,
    biggest_pot_won: 0,
    biggest_hand_profit: 0,
    longest_session_blocks: 11_818,
    first_seen_block: 1478,
    ...over
});

const reply = (rows: ProfileStatsRow[], count: number): ProfileReply => ({ rows, sessions: { aggregate: { count } } });

describe("toPlayerProfile", () => {
    it("maps a stats row and session count, renaming buy_in/cash_out and deriving rakeback from the tier", () => {
        const p = toPlayerProfile(reply([statsRow({ vip_tier: "gold" })], 39));
        expect(p).not.toBeNull();
        expect(p!.total_buy_ins).toBe(119_000_000); // total_buy_in → total_buy_ins
        expect(p!.total_cash_outs).toBe(60_270_000); // total_cash_out → total_cash_outs
        expect(p!.session_count).toBe(39); // from the aggregate, not the stats row
        expect(p!.rakeback_pct).toBe(10); // gold → 10% (vip.ts)
        expect(p!.vpip).toBe(5071); // passed through unchanged (byte-identical to REST)
        expect(p!.net_profit).toBe(-58_730_000);
    });

    it("leaves avg_session_length 0 (the page never renders it; GraphQL has no group-by avg)", () => {
        expect(toPlayerProfile(reply([statsRow()], 1))!.avg_session_length).toBe(0);
    });

    it("returns null for a wallet with no stats row", () => {
        expect(toPlayerProfile(reply([], 0))).toBeNull();
    });

    it("bronze derives 0% rakeback", () => {
        expect(toPlayerProfile(reply([statsRow({ vip_tier: "bronze" })], 0))!.rakeback_pct).toBe(0);
    });
});

describe("toPlayerSession", () => {
    const row = (over: Partial<SessionRow> = {}): SessionRow => ({
        game_id: "0xgame",
        join_block: 100,
        leave_block: 200,
        buy_in_amount: 500_000,
        cash_out_amount: 8000,
        indexed_at: "2026-12-01T00:00:00Z",
        tournament_id: null,
        game: { game_format: "cash", game_variant: "texas-holdem" },
        ...over
    });

    it("flattens the game relation and maps nulls to undefined", () => {
        const s = toPlayerSession("b521me", row());
        expect(s.player_address).toBe("b521me");
        expect(s.game_format).toBe("cash");
        expect(s.game_variant).toBe("texas-holdem");
        expect(s.created_at).toBe("2026-12-01T00:00:00Z");
        expect(s.leave_block).toBe(200);
    });

    it("tolerates a missing game relation and an open session", () => {
        const s = toPlayerSession("b521me", row({ game: null, leave_block: null, cash_out_amount: null, tournament_id: "0xt" }));
        expect(s.game_format).toBeUndefined();
        expect(s.leave_block).toBeUndefined();
        expect(s.cash_out_amount).toBeUndefined();
        expect(s.tournament_id).toBe("0xt");
    });
});

describe("sessionGameCounts", () => {
    it("counts sessions per format+variant, skipping rows without a game", () => {
        const rows: SessionGameRow[] = [
            { game: { game_format: "cash", game_variant: "texas-holdem" } },
            { game: { game_format: "cash", game_variant: "texas-holdem" } },
            { game: { game_format: "sit-and-go", game_variant: "texas-holdem" } },
            { game: null }
        ];
        expect(sessionGameCounts(rows)).toEqual([
            { game_format: "cash", game_variant: "texas-holdem", sessions: 2 },
            { game_format: "sit-and-go", game_variant: "texas-holdem", sessions: 1 }
        ]);
    });

    it("is empty for no sessions", () => {
        expect(sessionGameCounts([])).toEqual([]);
    });
});

describe("sessionsWhere", () => {
    it("filters by player only when no game filter is set", () => {
        expect(sessionsWhere("b521me", {})).toEqual({ player_address: { _eq: "b521me" } });
    });

    it("narrows through the game relation when a format/variant is set", () => {
        expect(sessionsWhere("b521me", { game_format: "cash", game_variant: "omaha" })).toEqual({
            player_address: { _eq: "b521me" },
            game: { game_format: { _eq: "cash" }, game_variant: { _eq: "omaha" } }
        });
    });
});
