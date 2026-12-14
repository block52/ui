import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PlayerProfilePage from "./PlayerProfilePage";
import { useIndexerApi } from "../context/IndexerApiContext";
import type { ProfileStatsRow, SessionRow } from "../utils/indexerProfile";

// A factory mock: the real module reads import.meta.env, which Jest can't parse.
jest.mock("../context/IndexerApiContext", () => ({ useIndexerApi: jest.fn() }));
jest.mock("../components/common/AnimatedBackground", () => ({ AnimatedBackground: () => null }));
// The common barrel pulls in colorConfig (import.meta.env); the page only needs Pagination from it.
jest.mock("../components/common", () => ({ Pagination: () => null }));

const ADDRESS = "b521profiletest";

// One `graphql(query, vars)` spy stands in for the three queries the page runs
// (ui#1025 step 2): profile stats, the paged session list, and the unfiltered
// session-game counts. Tests set the stats row, the session page and the game
// rows; the spy routes by the query text. Each reply is { data: … } (graphqlData).
const graphql = jest.fn();
let statsRow: ProfileStatsRow | null;
let sessionRows: SessionRow[];
let gameRows: { game: { game_format: string; game_variant: string } | null }[];
let sessionsCount: number;

function routeGraphql(query: string): unknown {
    if (query.includes("PlayerProfile")) {
        return { data: { rows: statsRow ? [statsRow] : [], sessions: { aggregate: { count: sessionsCount } } } };
    }
    if (query.includes("PlayerSessionGames")) {
        return { data: { rows: gameRows } };
    }
    return { data: { rows: sessionRows, total: { aggregate: { count: sessionRows.length } } } };
}

const stats = (overrides: Partial<ProfileStatsRow> = {}): ProfileStatsRow => ({
    player_address: ADDRESS,
    total_hands: 200,
    total_actions: 1000,
    total_buy_in: 5_000_000,
    total_cash_out: 6_000_000,
    net_profit: 1_000_000,
    vip_tier: "bronze",
    vip_points: 0,
    total_rake_contributed: 0,
    current_month_rake: 0,
    vpip: 2550,
    pfr: 1200,
    aggression_factor: 127,
    wtsd: 3000,
    won_at_showdown: 5000,
    total_bets: 10,
    total_raises: 9,
    total_calls: 15,
    total_folds: 40,
    total_checks: 20,
    biggest_pot_won: 0,
    biggest_hand_profit: 0,
    longest_session_blocks: 0,
    first_seen_block: 100,
    ...overrides
});

const session = (game_id: string, overrides: Partial<SessionRow> = {}): SessionRow => ({
    game_id,
    join_block: 100,
    leave_block: 150,
    buy_in_amount: 2_000_000,
    cash_out_amount: 2_500_000,
    indexed_at: "2026-11-20T00:00:00Z",
    tournament_id: null,
    game: null,
    ...overrides
});

// Three sit-and-go + one cash session, for the unfiltered game-count menu.
const GAME_ROWS = [
    { game: { game_format: "sit-and-go", game_variant: "texas-holdem" } },
    { game: { game_format: "sit-and-go", game_variant: "texas-holdem" } },
    { game: { game_format: "cash", game_variant: "omaha" } }
];

/** The variables the paged-session query (not the game-count query) was last called with. */
const lastSessionVars = (): Record<string, unknown> | undefined =>
    [...graphql.mock.calls].reverse().find(([q]: [string]) => q.includes("query PlayerSessions("))?.[1];

function renderProfile() {
    return render(
        <MemoryRouter initialEntries={[`/players/${ADDRESS}`]}>
            <Routes>
                <Route path="/players/:address" element={<PlayerProfilePage />} />
            </Routes>
        </MemoryRouter>
    );
}

describe("PlayerProfilePage", () => {
    beforeEach(() => {
        graphql.mockReset();
        statsRow = stats();
        sessionRows = [];
        gameRows = GAME_ROWS;
        sessionsCount = 3;
        graphql.mockImplementation((query: string) => Promise.resolve(routeGraphql(query)));
        (useIndexerApi as jest.Mock).mockReturnValue({ graphql });
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    });

    it("labels each session with its game, and shows an unfinished one as open", async () => {
        sessionRows = [
            session("0xopen000000000000000000000000000001", {
                leave_block: null,
                cash_out_amount: null,
                game: { game_format: "sit-and-go", game_variant: "texas-holdem" }
            }),
            session("0xcash000000000000000000000000000002", { game: { game_format: "cash", game_variant: "omaha" } })
        ];
        renderProfile();

        const rows = await screen.findAllByRole("row");
        const [, open, cash] = rows;
        expect(within(open).getByText("Sit & Go · Texas Hold'em")).toBeInTheDocument();
        expect(within(open).getByText("Open")).toBeInTheDocument();
        expect(within(open).queryByText("$0.00")).not.toBeInTheDocument();
        expect(within(cash).getByText("Cash Game · Omaha")).toBeInTheDocument();
        expect(within(cash).getByText("$2.50")).toBeInTheDocument();
        expect(within(cash).queryByText("Open")).not.toBeInTheDocument();
    });

    it("filters the history by game on the indexer, from page 1", async () => {
        sessionRows = [session("0xa", { game: { game_format: "cash", game_variant: "omaha" } })];
        renderProfile();

        const menu = await screen.findByRole("combobox", { name: "Filter sessions by game" });
        expect(
            within(menu)
                .getAllByRole("option")
                .map(o => o.textContent)
        ).toEqual(["All games", "Sit & Go · Texas Hold'em (2)", "Cash Game · Omaha (1)"]);

        fireEvent.change(menu, { target: { value: "cash:omaha" } });
        await waitFor(() =>
            expect(lastSessionVars()?.where).toEqual({ player_address: { _eq: ADDRESS }, game: { game_format: { _eq: "cash" }, game_variant: { _eq: "omaha" } } })
        );

        fireEvent.change(menu, { target: { value: "all" } });
        await waitFor(() => expect(lastSessionVars()?.where).toEqual({ player_address: { _eq: ADDRESS } }));
    });

    it("shows plain game ids and no menu on an indexer without game details", async () => {
        sessionRows = [session("0xabcdef0000000000000000000000000000123456")]; // game: null
        gameRows = []; // no game relations anywhere → no filter menu
        renderProfile();

        await screen.findByText("Session History");
        await screen.findByText("0xabcdef...123456");
        expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
        expect(screen.queryByText(/Texas Hold'em|Omaha/)).not.toBeInTheDocument();
    });

    it("shows dashes, not 0%, for playing style when the player has no hands", async () => {
        statsRow = stats({ total_hands: 0, vpip: 0, pfr: 0, wtsd: 0, won_at_showdown: 0, aggression_factor: 0 });
        sessionRows = [];
        renderProfile();

        await screen.findByText("Playing Style");
        expect(screen.queryByText("0.00%")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "About VPIP" })).toBeInTheDocument();
        expect(screen.getAllByText("—")).toHaveLength(5);
    });

    it("refreshes when the tab comes back, keeping the page on screen, and keeps it if the refresh fails", async () => {
        sessionRows = [session("0xa", { game: { game_format: "sit-and-go", game_variant: "texas-holdem" } })];
        const profileCalls = () => graphql.mock.calls.filter(([q]: [string]) => q.includes("PlayerProfile")).length;
        renderProfile();
        await screen.findByText("Playing Style");
        await waitFor(() => expect(profileCalls()).toBe(1));

        statsRow = stats({ vpip: 4100 });
        act(() => {
            window.dispatchEvent(new Event("focus"));
        });
        expect(screen.queryByText("Loading player...")).not.toBeInTheDocument();
        await screen.findByText("41.00%");
        await waitFor(() => expect(profileCalls()).toBe(2));

        jest.spyOn(console, "error").mockImplementation(() => {});
        // Next profile query rejects; the page keeps what it has.
        graphql.mockImplementationOnce((query: string) =>
            query.includes("PlayerProfile") ? Promise.reject(new Error("indexer down")) : Promise.resolve(routeGraphql(query))
        );
        await act(async () => {
            // Past the focus coalescing window.
            await new Promise(resolve => setTimeout(resolve, 300));
            window.dispatchEvent(new Event("focus"));
        });
        await waitFor(() => expect(profileCalls()).toBe(3));
        expect(screen.getByText("41.00%")).toBeInTheDocument();
        expect(screen.queryByText("indexer down")).not.toBeInTheDocument();
    });
});
