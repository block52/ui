import { toHandDetail, toHandList, type HandDetailRow, type HandListRow } from "./indexerHands";

const listRow = (hand_number: number): HandListRow => ({
    game_id: "0xgame",
    hand_number,
    block_height: 1000 + hand_number,
    deck_seed: "seed" + hand_number,
    tx_hash: "0xtx" + hand_number,
    indexed_at: "2026-10-14T07:02:25.110122Z"
});

const detailRow = (over: Partial<HandDetailRow> = {}): HandDetailRow => ({
    ...listRow(11),
    cards: [
        { card: "8s", card_type: "community", position: 0 },
        { card: "Ah", card_type: "hole", position: 0 }
    ],
    result: { winner_count: 1, community_cards: ["8s", "Qc", "4d", "9h", "5c"], tx_hash: "0xresult", indexed_at: "2026-10-14T07:02:25.110122Z" },
    ...over
});

describe("toHandList", () => {
    it("maps rows to HandListItem, renaming indexed_at and leaving deck empty", () => {
        const list = toHandList([listRow(1), listRow(2)]);
        expect(list).toHaveLength(2);
        expect(list[0]).toEqual({
            game_id: "0xgame",
            hand_number: 1,
            block_height: 1001,
            deck_seed: "seed1",
            deck: "",
            tx_hash: "0xtx1",
            created_at: "2026-10-14T07:02:25.110122Z"
        });
    });

    it("is empty for no hands", () => {
        expect(toHandList([])).toEqual([]);
    });
});

describe("toHandDetail", () => {
    it("maps the hand with its revealed cards and result", () => {
        const hand = toHandDetail([detailRow()]);
        expect(hand).not.toBeNull();
        expect(hand!.hand_number).toBe(11);
        expect(hand!.created_at).toBe("2026-10-14T07:02:25.110122Z");
        expect(hand!.deck).toBe(""); // server never returned a deck
        expect(hand!.revealed_cards).toHaveLength(2);
        expect(hand!.revealed_cards[0]).toMatchObject({ card: "8s", card_type: "community", position: 0, hand_number: 11 });
        expect(hand!.result).toMatchObject({ winner_count: 1, community_cards: ["8s", "Qc", "4d", "9h", "5c"], created_at: "2026-10-14T07:02:25.110122Z" });
    });

    it("keeps a null result and empty cards when the hand has none", () => {
        const hand = toHandDetail([detailRow({ cards: [], result: null })]);
        expect(hand!.result).toBeNull();
        expect(hand!.revealed_cards).toEqual([]);
    });

    it("returns null when the hand isn't indexed", () => {
        expect(toHandDetail([])).toBeNull();
    });
});
