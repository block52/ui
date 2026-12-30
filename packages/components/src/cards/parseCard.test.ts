import { parseCard, SUIT_SYMBOLS } from "./parseCard";

describe("parseCard", () => {
    it.each([
        ["AS", { rank: "A", suit: "S" }],
        ["td", { rank: "10", suit: "D" }],
        ["10d", { rank: "10", suit: "D" }],
        ["A♠", { rank: "A", suit: "S" }],
        ["2c", { rank: "2", suit: "C" }],
        [" KH ", { rank: "K", suit: "H" }]
    ])("parses %s", (code, expected) => {
        expect(parseCard(code)).toEqual(expected);
    });

    it.each(["", "X", "1S", "AX", "100d", "♠A", "ASX"])("rejects %s", code => {
        expect(parseCard(code)).toBeNull();
    });

    it("maps every suit to its symbol", () => {
        expect(SUIT_SYMBOLS).toEqual({ S: "♠", H: "♥", D: "♦", C: "♣" });
    });
});
