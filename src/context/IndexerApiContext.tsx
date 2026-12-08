import React, { useContext, useMemo } from "react";
import { IndexerApi } from "../apis/Api";

const IndexerApiContext = React.createContext<IndexerApi | null>(null);

export const IndexerApiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // secure: false — the indexer has no use for the UI's own token, and that header would replace the GraphQL API key (ui#1025).
    const api = useMemo(
        () =>
            new IndexerApi({
                baseUrl: import.meta.env.VITE_INDEXER_URL || "https://indexer.block52.xyz",
                secure: false,
                apiKey: import.meta.env.VITE_INDEXER_API_KEY
            }),
        []
    );
    return <IndexerApiContext.Provider value={api}>{children}</IndexerApiContext.Provider>;
};

export const useIndexerApi = (): IndexerApi => {
    const context = useContext(IndexerApiContext);
    if (!context) {
        throw new Error("useIndexerApi must be used within an IndexerApiProvider");
    }
    return context;
};
