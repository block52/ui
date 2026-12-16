/**
 * Favourite hands: hands a player stars from a replay so they can find and
 * rewatch them later from My Hands. They are the viewer's own bookmarks, so
 * they live in this browser's localStorage (like player notes), newest first.
 */
import { isNumber, isRecord, isString } from "@block52/ui-sdk/helpers";

export type FavouriteHand = {
    tableId: string;
    handNumber: number;
    /** What the table was, for the list: e.g. "Texas Hold'em · $1 / $2". */
    label: string;
    /** When it was starred (ms since epoch). */
    savedAt: number;
};

export const FAVOURITE_HANDS_STORAGE_KEY = "b52.favouriteHands.v1";

/** Most hands kept, so the list can never fill localStorage. The oldest go first. */
export const MAX_FAVOURITE_HANDS = 500;

const isFavouriteHandRecord = (value: unknown): value is FavouriteHand =>
    isRecord(value) && isString(value.tableId) && isNumber(value.handNumber) && isString(value.label) && isNumber(value.savedAt);

/** The stored list, keeping only well-formed entries; anything unreadable is an empty list. */
export const parseFavouriteHands = (raw: string | null): FavouriteHand[] => {
    if (!isString(raw)) return [];
    try {
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter(isFavouriteHandRecord) : [];
    } catch {
        return [];
    }
};

export const serializeFavouriteHands = (list: FavouriteHand[]): string => JSON.stringify(list);

export const isFavouriteHand = (list: FavouriteHand[], tableId: string, handNumber: number): boolean =>
    list.some(f => f.tableId === tableId && f.handNumber === handNumber);

/** Stars a hand (newest first) or, if it is already starred, takes it off. */
export const toggleFavouriteHand = (list: FavouriteHand[], hand: Omit<FavouriteHand, "savedAt">, now: number): FavouriteHand[] =>
    isFavouriteHand(list, hand.tableId, hand.handNumber)
        ? list.filter(f => !(f.tableId === hand.tableId && f.handNumber === hand.handNumber))
        : [{ ...hand, savedAt: now }, ...list].slice(0, MAX_FAVOURITE_HANDS);

/** A stable key for list rows. */
export const favouriteHandKey = (hand: Pick<FavouriteHand, "tableId" | "handNumber">): string => `${hand.tableId}#${hand.handNumber}`;
