import { AWARD_HANDS_QUERY, AWARD_STATS_QUERY, bearerHeader, graphqlData, toPagedList } from "./indexerGraphql";

describe("bearerHeader", () => {
    it("builds the Authorization header", () => {
        expect(bearerHeader("b52_key", "VITE_INDEXER_API_KEY")).toEqual({ Authorization: "Bearer b52_key" });
    });

    it.each([undefined, ""])("throws naming the setting when the key is %p", apiKey => {
        expect(() => bearerHeader(apiKey, "VITE_INDEXER_API_KEY")).toThrow("VITE_INDEXER_API_KEY is not set");
    });
});

describe("graphqlData", () => {
    it("returns the data", () => {
        expect(graphqlData({ data: { rows: [1] } })).toEqual({ rows: [1] });
    });

    it("throws the server's messages, even when partial data came back", () => {
        expect(() => graphqlData({ data: { rows: [] }, errors: [{ message: "limit is at most 1000" }, { message: "query took too long" }] })).toThrow(
            "limit is at most 1000; query took too long"
        );
    });

    it.each([{}, { data: null }, { errors: [] }])("throws when the reply %p has no data", reply => {
        expect(() => graphqlData(reply)).toThrow("The indexer returned no data.");
    });
});

describe("toPagedList", () => {
    it("maps rows and the aggregate count to data and pagination.total", () => {
        expect(toPagedList({ rows: ["a", "b"], total: { aggregate: { count: 7 } } })).toEqual({ data: ["a", "b"], pagination: { total: 7 } });
    });
});

describe("award queries", () => {
    it.each([
        ["stats", AWARD_STATS_QUERY, "player_stats"],
        ["hands", AWARD_HANDS_QUERY, "hand_players"]
    ])("the %s query pages one table and reads its total", (_name, query, table) => {
        expect(query).toContain(`rows: ${table}(`);
        expect(query).toContain(`total: ${table}_aggregate`);
        expect(query).toContain("limit: $limit, offset: $offset");
    });
});
