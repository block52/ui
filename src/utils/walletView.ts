/** A USDC balance (decimal string, e.g. "1240.5") split for the big balance: "$1,240" and ".50". */
export const balanceParts = (usdc: string): { whole: string; cents: string } => {
    const n = Number(usdc);
    const fixed = (Number.isFinite(n) ? n : 0).toFixed(2);
    const [w, c] = fixed.split(".");
    return { whole: `$${Number(w).toLocaleString("en-US")}`, cents: `.${c}` };
};

/** A recovery phrase as numbered words, for the word grid. */
export const phraseWords = (mnemonic: string): string[] => mnemonic.trim().split(/\s+/).filter(Boolean);

/** The query flag that asks the lobby to open the Send window (the Wallet page's Send button). */
export const SEND_PARAM = "send";

/**
 * What importing a wallet should do, given the wallet already on this device:
 * - "same": the words are for this device's wallet, so there is nothing to do;
 * - "swap": this device's wallet has never held or moved money, so replace it straight away;
 * - "warn": it holds money or has history, so ask the player to back it up first.
 */
export type ImportStep = "same" | "swap" | "warn";

export const importStep = (currentAddress: string, importedAddress: string, balanceMicro: string, hasHistory: boolean): ImportStep => {
    if (currentAddress === importedAddress) return "same";
    const empty = BigInt(/^\d+$/.test(balanceMicro) ? balanceMicro : "0") === 0n;
    return empty && !hasHistory ? "swap" : "warn";
};
