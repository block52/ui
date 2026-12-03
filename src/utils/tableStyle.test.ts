import { TABLE_STYLES, TABLE_STYLE_LABELS, dealsFaceDown, flatChipLookFor, isTableStyle, nextTableStyle, skinAttrFor, stageShapeFor, tableStyleFromEnv, tableStyleFromUrl, usesFlagshipLayout, isThreeTableStyle, BLOCKCHAIN_POKER_CARD_BACK, BLOCKCHAIN_POKER_FELT_LOGO, cardBackStyleForTheme, feltLogoForTheme, isTableStyleOption, resolveDefaultTableStyle } from "./tableStyle";

describe("tableStyle", () => {
    it("knows every style and names each one", () => {
        expect(TABLE_STYLES).toEqual(["modern", "classic", "nouns", "blockchainpoker", "chipchair", "flagship", "badbeat", "maison"]);
        TABLE_STYLES.forEach(s => expect(TABLE_STYLE_LABELS[s]).toBeTruthy());
        expect(TABLE_STYLE_LABELS.chipchair).toBe("Chip and a Chair");
        expect(TABLE_STYLE_LABELS.flagship).toBe("Block52 Flagship");
        expect(TABLE_STYLE_LABELS.blockchainpoker).toBe("Blockchain Poker");
    });

    it("recognises style names and nothing else", () => {
        expect(isTableStyle("chipchair")).toBe(true);
        expect(isTableStyle("nouns")).toBe(true);
        expect(isTableStyle("Chip and a Chair")).toBe(false);
        expect(isTableStyle("")).toBe(false);
        expect(isTableStyle(undefined)).toBe(false);
        expect(isTableStyle(3)).toBe(false);
    });

    it("cycles through the styles and wraps", () => {
        expect(nextTableStyle("modern")).toBe("classic");
        expect(nextTableStyle("classic")).toBe("nouns");
        expect(nextTableStyle("nouns")).toBe("blockchainpoker");
        expect(nextTableStyle("blockchainpoker")).toBe("chipchair");
        expect(nextTableStyle("chipchair")).toBe("flagship");
        expect(nextTableStyle("flagship")).toBe("badbeat");
        expect(nextTableStyle("badbeat")).toBe("maison");
        expect(nextTableStyle("maison")).toBe("modern");
    });

    it("starts in the env style, or modern", () => {
        expect(tableStyleFromEnv("chipchair")).toBe("chipchair");
        expect(tableStyleFromEnv("flagship")).toBe("flagship");
        expect(tableStyleFromEnv("classic")).toBe("classic");
        expect(tableStyleFromEnv("purple")).toBe("modern");
        expect(tableStyleFromEnv(undefined)).toBe("modern");
    });

    it("lays the flagship out on its own stage shape", () => {
        expect(stageShapeFor("flagship")).toBe("flagship");
        expect(stageShapeFor("badbeat")).toBe("badbeat");
        expect(stageShapeFor("maison")).toBe("maison");
        expect(stageShapeFor("modern")).toBe("standard");
    });

    it("lays Bad Beat out like the flagship, under the flagship's stylesheet", () => {
        expect(TABLE_STYLE_LABELS.badbeat).toBe("Bad Beat");
        expect(usesFlagshipLayout("badbeat")).toBe(true);
        expect(TABLE_STYLE_LABELS.maison).toBe("Maison 52");
        expect(usesFlagshipLayout("maison")).toBe(true);
        expect(isThreeTableStyle("maison")).toBe(true);
        expect(isThreeTableStyle("badbeat")).toBe(true);
        expect(isThreeTableStyle("flagship")).toBe(false);
        expect(usesFlagshipLayout("flagship")).toBe(true);
        expect(skinAttrFor("badbeat")).toBe("flagship");
    });

    it("lays Chip and a Chair out like the flagship, and deals it face down", () => {
        expect(usesFlagshipLayout("chipchair")).toBe(true);
        expect(skinAttrFor("chipchair")).toBe("flagship");
        expect(stageShapeFor("chipchair")).toBe("chipchair");
        expect(dealsFaceDown("chipchair")).toBe(true);
        expect(dealsFaceDown("maison")).toBe(true);
        expect(dealsFaceDown("flagship")).toBe(false);
        expect(flatChipLookFor("chipchair")).toBe("chipchair");
        expect(flatChipLookFor("maison")).toBe("maison");
        expect(flatChipLookFor("badbeat")).toBe("badbeat");
    });
});

describe("tableStyleFromUrl", () => {
    it("opens the style a ?style= link names", () => {
        expect(tableStyleFromUrl("?style=maison", "modern")).toBe("maison");
        expect(tableStyleFromUrl("?seat=2&style=badbeat", "modern")).toBe("badbeat");
    });

    it("ignores case and spaces", () => {
        expect(tableStyleFromUrl("?style=%20Maison%20", "modern")).toBe("maison");
    });

    it("keeps the fallback when there is no style or an unknown one", () => {
        expect(tableStyleFromUrl("", "flagship")).toBe("flagship");
        expect(tableStyleFromUrl("?seat=2", "modern")).toBe("modern");
        expect(tableStyleFromUrl("?style=neon", "modern")).toBe("modern");
        expect(tableStyleFromUrl("?style=", "classic")).toBe("classic");
    });
});

describe("dealsFaceDown (Flagship flip option)", () => {
    it("deals the Flagship board face up unless the player picks the flip", () => {
        expect(dealsFaceDown("flagship")).toBe(false);
        expect(dealsFaceDown("flagship", true)).toBe(true);
    });

    it("keeps the 3D tables and Chip and a Chair face down, and the others face up, whatever the option", () => {
        expect(dealsFaceDown("maison", false)).toBe(true);
        expect(dealsFaceDown("chipchair", false)).toBe(true);
        expect(dealsFaceDown("modern", true)).toBe(false);
    });

    it("accepts known appearance ids and rejects anything else", () => {
        expect(isTableStyleOption("blockchainpoker")).toBe(true);
        expect(isTableStyleOption("modern")).toBe(true);
        expect(isTableStyleOption("unknown")).toBe(false);
        expect(isTableStyleOption(undefined)).toBe(false);
        expect(isTableStyleOption("")).toBe(false);
    });

    it("reads a valid VITE_TABLE_STYLE and falls back to modern otherwise", () => {
        expect(resolveDefaultTableStyle("blockchainpoker")).toBe("blockchainpoker");
        expect(resolveDefaultTableStyle("nouns")).toBe("nouns");
        expect(resolveDefaultTableStyle("")).toBe("modern");
        expect(resolveDefaultTableStyle(undefined)).toBe("modern");
        expect(resolveDefaultTableStyle("neon")).toBe("modern");
    });

    it("selects the Blockchain Poker felt logo by appearance, not the club logo", () => {
        expect(feltLogoForTheme("blockchainpoker", "/poker.svg")).toBe(BLOCKCHAIN_POKER_FELT_LOGO);
        expect(feltLogoForTheme("modern", "/poker.svg")).toBe("/poker.svg");
        expect(feltLogoForTheme("nouns", "/custom.png")).toBe("/custom.png");
    });

    it("selects the Blockchain Poker card-back token only for that appearance", () => {
        expect(cardBackStyleForTheme("blockchainpoker", "default")).toBe("blockchainpoker");
        expect(cardBackStyleForTheme("blockchainpoker", "https://example.com/back.svg")).toBe("blockchainpoker");
        expect(cardBackStyleForTheme("modern", "default")).toBe("default");
        expect(cardBackStyleForTheme("classic", "legacy")).toBe("legacy");
        expect(BLOCKCHAIN_POKER_CARD_BACK).toBe("/appearances/blockchain-poker/card-back-charcoal.svg");
    });
});
