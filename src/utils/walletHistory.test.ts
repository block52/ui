import { balanceHistory, historyFull, historyLabel, txsOf, usdcDelta, usdcIn, type ChainTx } from "./walletHistory";

const ME = "b521me";
const tx = (hash: string, at: string, received: string, spent: string): ChainTx => ({
    txhash: hash,
    timestamp: at,
    events: [
        { type: "coin_received", attributes: [{ key: "receiver", value: ME }, { key: "amount", value: received }] },
        { type: "coin_spent", attributes: [{ key: "spender", value: ME }, { key: "amount", value: spent }] },
        { type: "coin_received", attributes: [{ key: "receiver", value: "b521other" }, { key: "amount", value: "999usdc" }] }
    ]
});

describe("wallet history", () => {
    it("reads USDC out of amount lists", () => {
        expect(usdcIn("1000000usdc,5stake")).toBe(1_000_000);
        expect(usdcIn("5stake")).toBe(0);
        expect(usdcIn("")).toBe(0);
    });

    it("works out what a transaction did to this wallet only", () => {
        expect(usdcDelta(tx("a", "t", "5000000usdc", "200usdc"), ME)).toBe(4_999_800);
    });

    it("steps back from today's balance through each move, oldest first, counting each transaction once", () => {
        const txs = [tx("a", "2026-11-01T00:00:00Z", "50000000usdc", "0usdc"), tx("b", "2026-11-02T00:00:00Z", "0usdc", "20000000usdc"), tx("b", "2026-11-02T00:00:00Z", "0usdc", "20000000usdc")];
        const h = balanceHistory(30_000_000, txs, ME, "2026-12-01T00:00:00Z");
        expect(h.map(p => p.value)).toEqual([0, 50, 30, 30]);
        expect(h[h.length - 1].key).toBe("2026-12-01T00:00:00Z");
    });

    it("has nothing to draw without moves", () => {
        expect(balanceHistory(10, [], ME)).toEqual([]);
    });

    it("reads a tx-search reply safely", () => {
        expect(txsOf({ tx_responses: [{ txhash: "h", timestamp: "t", events: [] }] })).toHaveLength(1);
        expect(txsOf(null)).toEqual([]);
    });
});

describe("wallet history labels", () => {
    it("names the starting point and dates the rest", () => {
        expect(historyLabel("2026-11-27T10:00:00Z~before")).toBe("Before");
        expect(historyLabel("2026-11-27T10:00:00")).toBe("27 Nov");
        expect(historyFull("2026-11-27T21:41:00")).toBe("27 Nov, 9:41 pm");
    });
});
