import { revealedPacks } from "./quickChatReveal";

const packs = [{ id: "a" }, { id: "b" }, { id: "c" }];
const stickers = [
    { id: "a1", pack: "a" },
    { id: "b1", pack: "b" },
    { id: "a2", pack: "a" },
    { id: "b2", pack: "b" },
    { id: "c1", pack: "c" }
];

describe("revealedPacks", () => {
    it("fills packs in order up to the count", () => {
        expect(revealedPacks(packs, stickers, 3).map(p => [p.pack.id, p.stickers.map(s => s.id)])).toEqual([
            ["a", ["a1", "a2"]],
            ["b", ["b1"]]
        ]);
    });

    it("shows everything once the count covers it", () => {
        expect(revealedPacks(packs, stickers, 99).flatMap(p => p.stickers)).toHaveLength(5);
    });

    it("shows nothing for zero or less", () => {
        expect(revealedPacks(packs, stickers, 0)).toEqual([]);
        expect(revealedPacks(packs, stickers, -1)).toEqual([]);
    });

    it("skips a pack with no stickers", () => {
        expect(revealedPacks([{ id: "x" }, ...packs], stickers, 1).map(p => p.pack.id)).toEqual(["a"]);
    });
});
