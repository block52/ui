import { NonPlayerActionType, PlayerActionType, type LegalActionDTO, type PlayerDTO } from "@block52/poker-vm-sdk";
import { canComeBack, isPlayerAway } from "./awayState";

const legal = (action: string): LegalActionDTO => ({ action, min: "0", max: "0", index: 1 }) as LegalActionDTO;

describe("isPlayerAway", () => {
    it("is true only when the engine says so", () => {
        expect(isPlayerAway({ away: true } as PlayerDTO)).toBe(true);
        expect(isPlayerAway({ away: false } as PlayerDTO)).toBe(false);
    });

    it("is false when the field is absent (cash tables, older states)", () => {
        expect(isPlayerAway({} as PlayerDTO)).toBe(false);
        expect(isPlayerAway(null)).toBe(false);
        expect(isPlayerAway(undefined)).toBe(false);
    });
});

describe("canComeBack", () => {
    it("is true when im-back is a legal action", () => {
        expect(canComeBack([legal(NonPlayerActionType.IM_BACK)])).toBe(true);
        expect(canComeBack([legal(PlayerActionType.FOLD), legal(NonPlayerActionType.IM_BACK)])).toBe(true);
    });

    it("is false otherwise", () => {
        expect(canComeBack([legal(PlayerActionType.FOLD), legal(NonPlayerActionType.TIME_BANK)])).toBe(false);
        expect(canComeBack([])).toBe(false);
        expect(canComeBack(null)).toBe(false);
    });
});
