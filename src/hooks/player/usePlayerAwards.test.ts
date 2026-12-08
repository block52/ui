import { act, renderHook, waitFor } from "@testing-library/react";
import { usePlayerAwards } from "./usePlayerAwards";
import { useIndexerApi } from "../../context/IndexerApiContext";
import { AWARD_HANDS_QUERY, AWARD_STATS_QUERY } from "../../utils/indexerGraphql";

// A factory mock: the real module reads import.meta.env, which Jest can't parse.
jest.mock("../../context/IndexerApiContext", () => ({ useIndexerApi: jest.fn() }));

const graphql = jest.fn();
(useIndexerApi as jest.Mock).mockReturnValue({ graphql });

interface Paging {
    limit: number;
    offset: number;
}

const statsRow = (player_address: string, total_folds = 100, total_checks = 200) => ({
    player_address,
    total_bets: 0,
    total_raises: 0,
    total_calls: 0,
    total_folds,
    total_checks
});
const handRow = (player_address: string, hand_number: number, won_amount: number) => ({ player_address, game_id: "0xa", hand_number, won_amount });
/** One page of a list of `total` rows, as the endpoint replies. */
const reply = <T>(rows: T[], total = rows.length) => ({ data: { rows, total: { aggregate: { count: total } } } });

/** Answers each query from its own list, a page at a time. */
const serve = (stats: ReturnType<typeof statsRow>[], hands: ReturnType<typeof handRow>[] = []) =>
    graphql.mockImplementation((query: string, { limit, offset }: Paging) => {
        const rows: unknown[] = query === AWARD_STATS_QUERY ? stats : hands;
        return Promise.resolve(reply(rows.slice(offset, offset + limit), rows.length));
    });

describe("usePlayerAwards", () => {
    beforeEach(() => {
        graphql.mockReset();
        jest.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
        (useIndexerApi as jest.Mock).mockReturnValue({ graphql });
    });

    it("computes the awards from the stats and hands lists", async () => {
        serve([statsRow("a", 300), statsRow("b", 10)]);

        const { result } = renderHook(() => usePlayerAwards());
        expect(result.current.loading).toBe(true);
        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.awards.find(award => award.id === "nit")?.podium[0].address).toBe("a");
        expect(result.current.rankedPlayers).toBe(2);
        expect(result.current.error).toBeNull();
    });

    it("makes one request per list when each fits a page, however many wallets there are", async () => {
        serve(Array.from({ length: 50 }, (_, index) => statsRow(`wallet-${index}`)));

        const { result } = renderHook(() => usePlayerAwards());
        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(graphql).toHaveBeenCalledTimes(2);
        expect(graphql).toHaveBeenCalledWith(AWARD_STATS_QUERY, { limit: 1000, offset: 0 });
        expect(graphql).toHaveBeenCalledWith(AWARD_HANDS_QUERY, { limit: 1000, offset: 0 });
    });

    it("reads every page of a list longer than one page", async () => {
        const hands = Array.from({ length: 1001 }, (_, index) => handRow("a", index + 1, 100));
        serve([statsRow("a")], hands);

        const { result } = renderHook(() => usePlayerAwards());
        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(graphql).toHaveBeenCalledWith(AWARD_HANDS_QUERY, { limit: 1000, offset: 1000 });
        expect(result.current.awards.find(award => award.id === "boss")?.podium[0].evidence).toBe("Won 1,001 of 1,001 hands: 100%");
    });

    it("counts a hand a wallet without stats won as a loss for a ranked wallet, and leaves out a hand nobody won", async () => {
        const fortyHands = (address: string, won: number) => Array.from({ length: 40 }, (_, index) => handRow(address, index + 1, won));
        serve([statsRow("ranked")], [...fortyHands("ranked", 0), handRow("ranked", 99, 0), ...fortyHands("no-stats", 100)]);

        const { result } = renderHook(() => usePlayerAwards());
        await waitFor(() => expect(result.current.loading).toBe(false));

        const cardDead = result.current.awards.find(award => award.id === "card-dead");
        expect(cardDead?.podium[0].evidence).toBe("Won 0 of 40 hands: 0%");
    });

    it("doesn't rank a wallet with too few decisions", async () => {
        serve([statsRow("sits-out-a-lot", 1, 1)]);

        const { result } = renderHook(() => usePlayerAwards());
        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.rankedPlayers).toBe(0);
        expect(result.current.awards).toEqual([]);
        expect(result.current.error).toBeNull();
    });

    it("reports the server's message when a query fails", async () => {
        graphql.mockResolvedValue({ errors: [{ message: "query took too long" }] });

        const { result } = renderHook(() => usePlayerAwards());
        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.error).toBe("query took too long");
        expect(result.current.awards).toEqual([]);
    });

    it("reports an error when a request fails", async () => {
        graphql.mockRejectedValue({ error: "Unauthorized" });

        const { result } = renderHook(() => usePlayerAwards());
        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.error).toBe("Unauthorized");
        expect(result.current.awards).toEqual([]);
    });

    it("recovers on refetch and clears the error", async () => {
        graphql.mockRejectedValue(new Error("500"));

        const { result } = renderHook(() => usePlayerAwards());
        await waitFor(() => expect(result.current.error).not.toBeNull());

        serve([statsRow("a")]);
        act(() => {
            result.current.refetch();
        });
        await waitFor(() => expect(result.current.awards).not.toEqual([]));
        expect(result.current.error).toBeNull();
    });

    it("drops a slow reply when a newer load has started", async () => {
        const held: ((value: unknown) => void)[] = [];
        graphql.mockImplementation(() => new Promise(resolve => held.push(resolve)));

        const { result } = renderHook(() => usePlayerAwards());
        await waitFor(() => expect(held).toHaveLength(2));

        serve([statsRow("new")]);
        act(() => {
            result.current.refetch();
        });
        await waitFor(() => expect(result.current.awards).not.toEqual([]));

        await act(async () => held.forEach(resolve => resolve(reply([statsRow("old", 300)]))));
        expect(result.current.awards[0].podium[0].address).toBe("new");
    });
});
