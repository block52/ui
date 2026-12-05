import { hasElements, isRecord } from "@block52/ui-sdk/helpers";

/**
 * A wallet's USDC balance over time, rebuilt from its own transactions on chain: start from today's balance and step
 * back through each move (money in, money out, buy-ins, cash-outs and fees all show up as coins received or spent).
 */

export interface ChainTx {
    txhash: string;
    timestamp: string;
    events: { type: string; attributes: { key: string; value: string }[] }[];
}

/** The micro-USDC in an amount list like "1000000usdc,5stake". */
export const usdcIn = (amounts: string): number =>
    amounts
        .split(",")
        .map(a => a.trim().match(/^(\d+)usdc$/))
        .reduce((n, m) => n + (m ? Number(m[1]) : 0), 0);

/** What one transaction did to this wallet's USDC, in micro-USDC: received minus spent. */
export function usdcDelta(tx: ChainTx, address: string): number {
    let delta = 0;
    for (const e of tx.events) {
        const attr = (k: string) => e.attributes.find(a => a.key === k)?.value ?? "";
        if (e.type === "coin_received" && attr("receiver") === address) delta += usdcIn(attr("amount"));
        if (e.type === "coin_spent" && attr("spender") === address) delta -= usdcIn(attr("amount"));
    }
    return delta;
}

/** The transactions in a tx-search reply, whatever shape it came in. */
export function txsOf(reply: unknown): ChainTx[] {
    const list = isRecord(reply) && Array.isArray(reply.tx_responses) ? reply.tx_responses : [];
    return list.filter(isRecord).map(t => ({
        txhash: String(t.txhash ?? ""),
        timestamp: String(t.timestamp ?? ""),
        events: Array.isArray(t.events) ? (t.events as ChainTx["events"]) : []
    }));
}

/**
 * The balance after each move, oldest first, ending with today's balance, in dollars. Moves that didn't touch USDC
 * are left out; the same transaction found twice (sent and received) counts once.
 */
export function balanceHistory(currentMicro: number, txs: ChainTx[], address: string, now = new Date().toISOString()): { key: string; value: number }[] {
    const seen = new Set<string>();
    const moves = txs
        .filter(t => (seen.has(t.txhash) ? false : (seen.add(t.txhash), true)))
        .map(t => ({ at: t.timestamp, delta: usdcDelta(t, address) }))
        .filter(m => m.delta !== 0)
        .sort((a, b) => b.at.localeCompare(a.at));
    if (!hasElements(moves)) return [];
    const points = [{ key: now, value: currentMicro / 1e6 }];
    let balance = currentMicro;
    for (const m of moves) {
        points.push({ key: m.at, value: balance / 1e6 });
        balance -= m.delta;
    }
    points.push({ key: `${moves[moves.length - 1].at}~before`, value: Math.max(0, balance) / 1e6 });
    return points.reverse();
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const at = (key: string) => new Date(key.replace(/~before$/, ""));
/** "27 Nov" under the line; "Before" for the starting point. */
export const historyLabel = (key: string): string => (key.endsWith("~before") ? "Before" : `${at(key).getDate()} ${MONTHS[at(key).getMonth()]}`);
/** "27 Nov, 9:41 pm" in the hover card. */
export const historyFull = (key: string): string => {
    if (key.endsWith("~before")) return "Before these moves";
    const d = at(key);
    const h = d.getHours();
    return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};
