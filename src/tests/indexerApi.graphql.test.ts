import { IndexerApi } from "../apis/Api";

describe("IndexerApi.graphql", () => {
    const QUERY = "query Q($limit: Int!) { rows: player_stats(limit: $limit) { player_address } }";
    // HTTPClient keeps its axios instance private; read it for the assertion only.
    const clientOf = (api: IndexerApi) => (api as unknown as { client: { post: jest.Mock } }).client;

    describe("POST", () => {
        it("posts the query and variables to /graphql with the API key", async () => {
            const api = new IndexerApi({ baseUrl: "http://indexer.test", secure: false, apiKey: "b52_public" });
            const client = clientOf(api);
            client.post = jest.fn().mockResolvedValue({ data: { data: { rows: [] } } });

            await expect(api.graphql(QUERY, { limit: 10 })).resolves.toEqual({ data: { rows: [] } });
            expect(client.post).toHaveBeenCalledWith(
                "/graphql",
                { query: QUERY, variables: { limit: 10 } },
                { headers: { Authorization: "Bearer b52_public" } }
            );
        });

        it("passes a reply with errors through for the caller to read", async () => {
            const api = new IndexerApi({ baseUrl: "http://indexer.test", secure: false, apiKey: "b52_public" });
            clientOf(api).post = jest.fn().mockResolvedValue({ data: { errors: [{ message: "limit is at most 1000" }] } });

            await expect(api.graphql(QUERY)).resolves.toEqual({ errors: [{ message: "limit is at most 1000" }] });
        });

        it("rejects with the response body when the key is refused", async () => {
            const api = new IndexerApi({ baseUrl: "http://indexer.test", secure: false, apiKey: "revoked" });
            clientOf(api).post = jest.fn().mockRejectedValue({ response: { data: { error: "Unauthorized" } } });

            await expect(api.graphql(QUERY)).rejects.toEqual({ error: "Unauthorized" });
        });

        it("throws without sending when no API key is configured", () => {
            const api = new IndexerApi({ baseUrl: "http://indexer.test", secure: false });
            const client = clientOf(api);
            client.post = jest.fn();

            expect(() => api.graphql(QUERY)).toThrow("VITE_INDEXER_API_KEY is not set");
            expect(client.post).not.toHaveBeenCalled();
        });
    });
});
