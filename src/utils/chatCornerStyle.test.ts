import { chatCornerStyle, chatLiftAboveSideColumn } from "./chatCornerStyle";

describe("chatLiftAboveSideColumn", () => {
    it("does not lift when there is no side column", () => {
        expect(chatLiftAboveSideColumn(0)).toBe(0);
        expect(chatLiftAboveSideColumn(-5)).toBe(0);
        expect(chatLiftAboveSideColumn(Number.NaN)).toBe(0);
    });

    it("lifts the panel just above a one-line waiting box", () => {
        // Column top: 80 + 47 + 8 = 135; the panel otherwise ends at 18 + 36 + 8 = 62.
        expect(chatLiftAboveSideColumn(47)).toBe(73);
    });

    it("grows with the column", () => {
        expect(chatLiftAboveSideColumn(120)).toBe(146);
    });

    it("rounds up so the panel never touches the column", () => {
        expect(chatLiftAboveSideColumn(47.4)).toBe(74);
    });
});

describe("chatCornerStyle", () => {
    it("pins the pill to the corner and sets the lift", () => {
        expect(chatCornerStyle(47)).toEqual({ "--b52-chat-bottom": "18px", "--b52-chat-lift": "73px" });
        expect(chatCornerStyle(0)).toEqual({ "--b52-chat-bottom": "18px", "--b52-chat-lift": "0px" });
    });
});
