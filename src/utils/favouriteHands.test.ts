import { MAX_FAVOURITE_HANDS, favouriteHandKey, isFavouriteHand, parseFavouriteHands, serializeFavouriteHands, toggleFavouriteHand, type FavouriteHand } from "./favouriteHands";

const hand = (tableId: string, handNumber: number, savedAt = 1): FavouriteHand => ({ tableId, handNumber, label: "Texas Hold'em · $1 / $2", savedAt });

describe("parseFavouriteHands", () => {
    it("reads what serialize wrote", () => {
        const list = [hand("0xa", 3), hand("0xb", 7)];
        expect(parseFavouriteHands(serializeFavouriteHands(list))).toEqual(list);
    });

    it("is empty with nothing stored, broken JSON or a non-list", () => {
        expect(parseFavouriteHands(null)).toEqual([]);
        expect(parseFavouriteHands("{oops")).toEqual([]);
        expect(parseFavouriteHands("{\"tableId\":\"0xa\"}")).toEqual([]);
    });

    it("drops malformed entries and keeps the good ones", () => {
        const raw = JSON.stringify([hand("0xa", 3), { tableId: "0xb", handNumber: "7" }, null, "x"]);
        expect(parseFavouriteHands(raw)).toEqual([hand("0xa", 3)]);
    });
});

describe("toggleFavouriteHand", () => {
    it("stars a hand at the top of the list, stamped with the time", () => {
        const list = toggleFavouriteHand([hand("0xa", 1)], { tableId: "0xb", handNumber: 2, label: "PLO · $2 / $5" }, 99);
        expect(list[0]).toEqual({ tableId: "0xb", handNumber: 2, label: "PLO · $2 / $5", savedAt: 99 });
        expect(list).toHaveLength(2);
    });

    it("takes a starred hand off", () => {
        const list = toggleFavouriteHand([hand("0xa", 1), hand("0xb", 2)], { tableId: "0xa", handNumber: 1, label: "" }, 5);
        expect(list).toEqual([hand("0xb", 2)]);
    });

    it("the same hand number on another table is a different hand", () => {
        const list = toggleFavouriteHand([hand("0xa", 1)], { tableId: "0xb", handNumber: 1, label: "" }, 5);
        expect(list).toHaveLength(2);
    });

    it("keeps at most the newest MAX_FAVOURITE_HANDS", () => {
        const full = Array.from({ length: MAX_FAVOURITE_HANDS }, (_, i) => hand("0xa", i + 1));
        const list = toggleFavouriteHand(full, { tableId: "0xz", handNumber: 1, label: "" }, 5);
        expect(list).toHaveLength(MAX_FAVOURITE_HANDS);
        expect(list[0].tableId).toBe("0xz");
        expect(isFavouriteHand(list, "0xa", MAX_FAVOURITE_HANDS)).toBe(false);
    });
});

describe("isFavouriteHand / favouriteHandKey", () => {
    it("matches on table and hand number", () => {
        const list = [hand("0xa", 3)];
        expect(isFavouriteHand(list, "0xa", 3)).toBe(true);
        expect(isFavouriteHand(list, "0xa", 4)).toBe(false);
        expect(isFavouriteHand([], "0xa", 3)).toBe(false);
    });

    it("keys a row by table and hand", () => {
        expect(favouriteHandKey({ tableId: "0xa", handNumber: 3 })).toBe("0xa#3");
    });
});
