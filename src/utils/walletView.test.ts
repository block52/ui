import { balanceParts, importStep, phraseWords } from "./walletView";

describe("balanceParts", () => {
    it("splits dollars and cents with thousands separators", () => {
        expect(balanceParts("1240.5")).toEqual({ whole: "$1,240", cents: ".50" });
        expect(balanceParts("0.00")).toEqual({ whole: "$0", cents: ".00" });
        expect(balanceParts("89.104")).toEqual({ whole: "$89", cents: ".10" });
    });

    it("shows $0.00 for something that isn't a number", () => {
        expect(balanceParts("")).toEqual({ whole: "$0", cents: ".00" });
        expect(balanceParts("abc")).toEqual({ whole: "$0", cents: ".00" });
    });
});

describe("phraseWords", () => {
    it("splits on any whitespace and drops blanks", () => {
        expect(phraseWords("  apple  banana\ncherry ")).toEqual(["apple", "banana", "cherry"]);
        expect(phraseWords("")).toEqual([]);
    });
});

describe("importStep", () => {
    it("does nothing when the words are for the wallet already here", () => {
        expect(importStep("b52abc", "b52abc", "5000000", true)).toBe("same");
    });

    it("swaps straight away when this wallet never held or moved money", () => {
        expect(importStep("b52new", "b52old", "0", false)).toBe("swap");
    });

    it("warns when this wallet holds money", () => {
        expect(importStep("b52new", "b52old", "1", false)).toBe("warn");
    });

    it("warns when this wallet is empty but has history (chips may be at a table)", () => {
        expect(importStep("b52new", "b52old", "0", true)).toBe("warn");
    });

    it("treats a balance that isn't a whole number of micro-USDC as empty", () => {
        expect(importStep("b52new", "b52old", "", false)).toBe("swap");
    });
});
