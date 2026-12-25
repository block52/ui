import { useCallback, useSyncExternalStore } from "react";
import { hasValue } from "@block52/ui-sdk/helpers";
import {
    FAVOURITE_HANDS_STORAGE_KEY,
    isFavouriteHand,
    parseFavouriteHands,
    serializeFavouriteHands,
    toggleFavouriteHand,
    type FavouriteHand
} from "../../utils/favouriteHands";

/**
 * Favourite hands store. One parsed list shared by every caller, re-read when
 * another page writes it: the mini replay is its own page in a frame, so a star
 * there shows on the table's page and on My Hands straight away.
 */
let cache: FavouriteHand[] | null = null;
const listeners = new Set<() => void>();

const notify = (): void => listeners.forEach(listener => listener());

const read = (): FavouriteHand[] => {
    if (hasValue(cache)) return cache;
    try {
        cache = parseFavouriteHands(localStorage.getItem(FAVOURITE_HANDS_STORAGE_KEY));
    } catch (err) {
        console.error("Failed to read favourite hands:", err);
        cache = [];
    }
    return cache;
};

const write = (list: FavouriteHand[]): void => {
    cache = list;
    try {
        localStorage.setItem(FAVOURITE_HANDS_STORAGE_KEY, serializeFavouriteHands(list));
    } catch (err) {
        console.error("Failed to save favourite hands:", err);
    }
    notify();
};

const onStorage = (event: StorageEvent): void => {
    // A null key means the whole of storage was cleared.
    if (hasValue(event.key) && event.key !== FAVOURITE_HANDS_STORAGE_KEY) return;
    cache = null;
    notify();
};

const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    if (listeners.size === 1) window.addEventListener("storage", onStorage);
    return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.removeEventListener("storage", onStorage);
    };
};

/** Test hook: forget the cached list so a test starts from localStorage. */
export const resetFavouriteHandsCache = (): void => {
    cache = null;
};

/** The starred hands (newest first), whether a hand is starred, and the star toggle. */
export const useFavouriteHands = () => {
    const favourites = useSyncExternalStore(subscribe, read, read);
    const isFavourite = useCallback((tableId: string, handNumber: number) => isFavouriteHand(favourites, tableId, handNumber), [favourites]);
    const toggle = useCallback((hand: Omit<FavouriteHand, "savedAt">) => write(toggleFavouriteHand(read(), hand, Date.now())), []);
    return { favourites, isFavourite, toggle };
};
