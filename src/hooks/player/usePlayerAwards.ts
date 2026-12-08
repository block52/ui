import { useCallback, useEffect, useRef, useState } from "react";
import { httpErrorMessage, isNetworkError } from "../../apis/HTTPClient";
import { useIndexerApi } from "../../context/IndexerApiContext";
import { AWARD_HANDS_QUERY, AWARD_STATS_QUERY, GraphQLPage, graphqlData, toPagedList } from "../../utils/indexerGraphql";
import { fetchAllPages } from "../../utils/pagedFetch";
import { AwardHandRow, AwardStats, computeAwards, PlayerAward, rankedLines, toAwardLines } from "../../utils/playerAwards";

interface UsePlayerAwardsResult {
    awards: PlayerAward[];
    /** Wallets with enough decisions to be ranked. */
    rankedPlayers: number;
    loading: boolean;
    error: string | null;
    refetch: () => void;
}

/**
 * The player awards, computed in the browser from the indexer's GraphQL API
 * (ui#1025): every wallet's action counts and every seat in every finished hand,
 * as two paged lists. The number of requests follows the number of rows, not the
 * number of wallets.
 *
 * Every seat is read, even a wallet's too small to win anything: it may have won
 * a hand against a wallet that can.
 */
export function usePlayerAwards(): UsePlayerAwardsResult {
    const indexerApi = useIndexerApi();
    const [awards, setAwards] = useState<PlayerAward[]>([]);
    const [rankedPlayers, setRankedPlayers] = useState<number>(0);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    // Bumped on every load and on unmount; a reply from an older generation is dropped.
    const generation = useRef(0);

    const readList = useCallback(
        <T>(query: string): Promise<T[]> =>
            fetchAllPages(async (limit, offset) => toPagedList(graphqlData(await indexerApi.graphql<GraphQLPage<T>>(query, { limit, offset })))),
        [indexerApi]
    );

    const refetch = useCallback(async () => {
        generation.current += 1;
        const gen = generation.current;
        setLoading(true);
        setError(null);
        try {
            const [stats, hands] = await Promise.all([readList<AwardStats>(AWARD_STATS_QUERY), readList<AwardHandRow>(AWARD_HANDS_QUERY)]);
            if (gen !== generation.current) return;

            const lines = toAwardLines(stats, hands);
            setAwards(computeAwards(lines));
            setRankedPlayers(rankedLines(lines).length);
        } catch (err) {
            if (gen !== generation.current) return;
            console.error("Failed to load player awards:", err);
            setAwards([]);
            setRankedPlayers(0);
            setError(
                isNetworkError(err) ? "The stats service (indexer) can't be reached right now. Try again shortly." : httpErrorMessage(err, "Failed to load the awards")
            );
        } finally {
            if (gen === generation.current) setLoading(false);
        }
    }, [readList]);

    useEffect(() => {
        refetch();
        return () => {
            generation.current += 1;
        };
    }, [refetch]);

    return { awards, rankedPlayers, loading, error, refetch };
}
