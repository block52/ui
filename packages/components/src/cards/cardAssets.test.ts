import { CARD_CODES, getCardBackUrl, getCardImageUrl } from "./cardAssets";

describe("card asset registry", () => {
    it("has all 52 codes", () => {
        expect(CARD_CODES).toHaveLength(52);
        expect(new Set(CARD_CODES).size).toBe(52);
    });

    it("resolves every code to an asset", () => {
        for (const code of CARD_CODES) {
            expect(getCardImageUrl(code)).toBeTruthy();
        }
    });

    it("is case-insensitive and falls back to the back for unknowns", () => {
        expect(getCardImageUrl("as")).toBe(getCardImageUrl("AS"));
        expect(getCardImageUrl("??")).toBe(getCardBackUrl());
        expect(getCardImageUrl("ZZ")).toBe(getCardBackUrl());
        expect(getCardImageUrl("")).toBe(getCardBackUrl());
    });

    it("passes a non-bundled back style through as a URL", () => {
        expect(getCardBackUrl("https://example.com/back.svg")).toBe("https://example.com/back.svg");
        expect(getCardBackUrl("default")).toBe(getCardBackUrl("block52"));
    });
});
