import { act, renderHook } from "@testing-library/react";
import { FAVOURITE_HANDS_STORAGE_KEY, parseFavouriteHands, serializeFavouriteHands } from "../../utils/favouriteHands";
import { resetFavouriteHandsCache, useFavouriteHands } from "./useFavouriteHands";

const hand = { tableId: "0xa", handNumber: 7, label: "Texas Hold'em · $1 / $2" };

describe("useFavouriteHands", () => {
    beforeEach(() => {
        localStorage.clear();
        resetFavouriteHandsCache();
    });

    it("starts empty", () => {
        const { result } = renderHook(() => useFavouriteHands());
        expect(result.current.favourites).toEqual([]);
        expect(result.current.isFavourite("0xa", 7)).toBe(false);
    });

    it("stars and unstars a hand, saving to localStorage", () => {
        const { result } = renderHook(() => useFavouriteHands());
        act(() => result.current.toggle(hand));
        expect(result.current.isFavourite("0xa", 7)).toBe(true);
        expect(parseFavouriteHands(localStorage.getItem(FAVOURITE_HANDS_STORAGE_KEY))).toHaveLength(1);

        act(() => result.current.toggle(hand));
        expect(result.current.isFavourite("0xa", 7)).toBe(false);
        expect(parseFavouriteHands(localStorage.getItem(FAVOURITE_HANDS_STORAGE_KEY))).toEqual([]);
    });

    it("every caller sees a star at once", () => {
        const a = renderHook(() => useFavouriteHands());
        const b = renderHook(() => useFavouriteHands());
        act(() => a.result.current.toggle(hand));
        expect(b.result.current.isFavourite("0xa", 7)).toBe(true);
    });

    it("picks up a star saved by another page (the mini replay frame)", () => {
        const { result } = renderHook(() => useFavouriteHands());
        act(() => {
            localStorage.setItem(FAVOURITE_HANDS_STORAGE_KEY, serializeFavouriteHands([{ ...hand, savedAt: 1 }]));
            window.dispatchEvent(new StorageEvent("storage", { key: FAVOURITE_HANDS_STORAGE_KEY }));
        });
        expect(result.current.isFavourite("0xa", 7)).toBe(true);
    });

    it("ignores other keys changing", () => {
        const { result } = renderHook(() => useFavouriteHands());
        const before = result.current.favourites;
        act(() => {
            window.dispatchEvent(new StorageEvent("storage", { key: "something.else" }));
        });
        expect(result.current.favourites).toBe(before);
    });
});
