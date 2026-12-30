export type Suit = "S" | "H" | "D" | "C";

export interface ParsedCard {
    rank: string;
    suit: Suit;
}

export const SUIT_SYMBOLS: Record<Suit, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };

export const SUIT_NAMES: Record<Suit, string> = { S: "spades", H: "hearts", D: "diamonds", C: "clubs" };

const SYMBOL_TO_SUIT: Record<string, Suit> = { "♠": "S", "♥": "H", "♦": "D", "♣": "C" };
const VALID_RANKS = new Set(["A", "K", "Q", "J", "T", "10", "9", "8", "7", "6", "5", "4", "3", "2"]);

/**
 * Parse "AS", "A♠", "th", or "10d" into rank + suit. Null when unrecognised.
 * The permissive superset of what either app accepted (the desktop's parser;
 * the web's cardFace only took two-character codes).
 */
export function parseCard(code: string): ParsedCard | null {
    const trimmed = code.trim();
    if (trimmed === "") return null;

    let rank: string;
    let suitChar: string;
    if (trimmed.length === 2) {
        rank = trimmed[0].toUpperCase();
        suitChar = trimmed[1];
    } else if (trimmed.length === 3 && trimmed.slice(0, 2).toUpperCase() === "10") {
        rank = "10";
        suitChar = trimmed[2];
    } else {
        return null;
    }

    if (!VALID_RANKS.has(rank)) return null;

    let suit: Suit | undefined = SYMBOL_TO_SUIT[suitChar];
    if (suit === undefined) {
        const upper = suitChar.toUpperCase();
        if (upper === "S" || upper === "H" || upper === "D" || upper === "C") {
            suit = upper;
        }
    }
    if (suit === undefined) return null;

    return { rank: rank === "T" ? "10" : rank, suit };
}
