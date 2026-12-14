import { hasContent, hasElements, hasValue } from "@block52/ui-sdk/helpers";

/**
 * Helpers for the indexer's GraphQL endpoint (ui#1025, block52/indexer API.md).
 * The endpoint answers 200 with `data` and/or `errors`, so a failed query has to
 * be read out of the reply.
 */

/** A GraphQL variable value: a scalar, or a nested object/array (e.g. a `where` filter). */
export type GraphQLValue = string | number | boolean | null | GraphQLValue[] | { [key: string]: GraphQLValue };
export type GraphQLVariables = Record<string, GraphQLValue>;

export interface GraphQLError {
    message: string;
}

export interface GraphQLReply<T> {
    data?: T | null;
    errors?: GraphQLError[];
}

/** One page of a list, read with its total in the same request: `rows` is the list, `total` its `_aggregate`. */
export interface GraphQLPage<T> {
    rows: T[];
    total: { aggregate: { count: number } };
}

/** The `Authorization` header for an API key. Throws when the key isn't configured, naming the setting. */
export const bearerHeader = (apiKey: string | undefined, settingName: string): { Authorization: string } => {
    if (!hasContent(apiKey)) throw new Error(`${settingName} is not set`);
    return { Authorization: `Bearer ${apiKey}` };
};

/** A reply's data. Throws the server's messages when the query failed, or when there's no data at all. */
export const graphqlData = <T>(reply: GraphQLReply<T>): T => {
    if (hasElements(reply.errors)) throw new Error(reply.errors.map(error => error.message).join("; "));
    if (!hasValue(reply.data)) throw new Error("The indexer returned no data.");
    return reply.data;
};

/** A GraphQL page in the `{ data, pagination }` shape fetchAllPages reads. */
export const toPagedList = <T>(page: GraphQLPage<T>): { data: T[]; pagination: { total: number } } => ({
    data: page.rows,
    pagination: { total: page.total.aggregate.count }
});

/**
 * The player awards' data (see utils/playerAwards): every wallet's action
 * counts, and every seat in every finished hand. The table's key is always the
 * last sort column on the server, so offset paging is stable.
 */
export const AWARD_STATS_QUERY = `query AwardStats($limit: Int!, $offset: Int!) {
    rows: player_stats(order_by: {player_address: asc}, limit: $limit, offset: $offset) {
        player_address
        total_bets
        total_raises
        total_calls
        total_folds
        total_checks
    }
    total: player_stats_aggregate { aggregate { count } }
}`;

export const AWARD_HANDS_QUERY = `query AwardHands($limit: Int!, $offset: Int!) {
    rows: hand_players(order_by: {id: asc}, limit: $limit, offset: $offset) {
        player_address
        game_id
        hand_number
        won_amount
    }
    total: hand_players_aggregate { aggregate { count } }
}`;
