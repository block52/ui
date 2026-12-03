import { useEffect, useState } from "react";
import { useCosmosApi } from "../../context/CosmosApiContext";
import { hasContent } from "@block52/ui-sdk/helpers";
import { balanceHistory, txsOf } from "../../utils/walletHistory";

/**
 * The wallet's USDC balance over its latest moves (up to 50 each way), rebuilt from the chain. Refetches when the
 * balance changes, so a deposit shows up on the line.
 */
export const useWalletHistory = (address: string | null | undefined, currentMicro: string): { points: { key: string; value: number }[]; loading: boolean } => {
    const api = useCosmosApi();
    const [points, setPoints] = useState<{ key: string; value: number }[]>([]);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        if (!hasContent(address)) return;
        let on = true;
        (async () => {
            try {
                const [spent, received] = await Promise.all([api.searchTxsNewest(`coin_spent.spender='${address}'`, 50), api.searchTxsNewest(`coin_received.receiver='${address}'`, 50)]);
                if (on) setPoints(balanceHistory(Number(currentMicro), [...txsOf(spent), ...txsOf(received)], address));
            } catch (err) {
                console.error("Couldn't load the wallet's history:", err);
            } finally {
                if (on) setLoading(false);
            }
        })();
        return () => {
            on = false;
        };
    }, [api, address, currentMicro]);
    return { points, loading };
};
