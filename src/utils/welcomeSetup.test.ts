import { phraseWords, shouldOfferWelcome } from "./welcomeSetup";

describe("shouldOfferWelcome", () => {
    it("offers only to a visitor whose wallet was just made, with no club sign-in, who has not seen it", () => {
        expect(shouldOfferWelcome({ pending: true, seen: false })).toBe(true);
        expect(shouldOfferWelcome({ pending: false, seen: false })).toBe(false);
        expect(shouldOfferWelcome({ pending: true, seen: true })).toBe(false);
    });
});

describe("phraseWords", () => {
    it("splits on any spacing", () => {
        expect(phraseWords("  legal  winner\nthank ")).toEqual(["legal", "winner", "thank"]);
        expect(phraseWords("")).toEqual([]);
    });
});
