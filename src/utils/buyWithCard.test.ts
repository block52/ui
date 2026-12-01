import { isEthAddress, returnUrlFor, showBuyWithCard } from "./buyWithCard";

describe("buy with card", () => {
    it("knows an Ethereum address", () => {
        expect(isEthAddress("0x1111111111111111111111111111111111111111")).toBe(true);
        expect(isEthAddress(" 0xAbCdEf1111111111111111111111111111111111 ")).toBe(true);
        expect(isEthAddress("b521abc")).toBe(false);
        expect(isEthAddress("0x123")).toBe(false);
    });
    it("shows the button only when the Circle offers it with a provider", () => {
        expect(showBuyWithCard(null)).toBe(false);
        expect(showBuyWithCard({ available: false, reason: "off" })).toBe(false);
        expect(showBuyWithCard({ available: true, provider: "ramp", providerName: "Ramp", sandbox: true })).toBe(true);
    });
    it("sends the player back to the Circle's page", () => {
        expect(returnUrlFor("https://lobby.test", "fish union")).toBe("https://lobby.test/club/fish%20union");
    });
});
