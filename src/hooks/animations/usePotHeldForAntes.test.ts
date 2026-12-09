import { act, renderHook } from "@testing-library/react";
import { NonPlayerActionType, PlayerActionType } from "@block52/poker-vm-sdk";
import { usePotHeldForAntes } from "./usePotHeldForAntes";
import { ANTE_LAND_MS } from "../../utils/chipMotion";

let mockActed: { type: "playerActed"; action: { seat: number; action: string; amount: string } }[] = [];
jest.mock("../game/useGameEvents", () => ({ useGameEvents: () => mockActed }));

const antes = () => [
    { type: "playerActed" as const, action: { seat: 2, action: PlayerActionType.BIG_BLIND, amount: "100" } },
    { type: "playerActed" as const, action: { seat: 2, action: NonPlayerActionType.ANTE, amount: "25" } },
    { type: "playerActed" as const, action: { seat: 3, action: NonPlayerActionType.ANTE, amount: "25" } }
];
const key = (pot: number) => String(pot);

describe("usePotHeldForAntes", () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockActed = [];
    });
    afterEach(() => jest.useRealTimers());

    it("shows the live pot when no antes are moving", () => {
        const { result, rerender } = renderHook(({ pot }) => usePotHeldForAntes(pot, key), { initialProps: { pot: 50 } });
        rerender({ pot: 150 });
        expect(result.current).toEqual({ value: 150, landed: false });
    });

    it("keeps the pot from before the antes until they land, then swells", () => {
        const { result, rerender } = renderHook(({ pot }) => usePotHeldForAntes(pot, key), { initialProps: { pot: 50 } });
        mockActed = antes();
        rerender({ pot: 200 });
        expect(result.current.value).toBe(50);
        act(() => {
            jest.advanceTimersByTime(ANTE_LAND_MS - 100);
        });
        rerender({ pot: 200 });
        expect(result.current.value).toBe(50);
        act(() => {
            jest.advanceTimersByTime(150);
        });
        expect(result.current).toEqual({ value: 200, landed: true });
        act(() => {
            jest.advanceTimersByTime(500);
        });
        expect(result.current.landed).toBe(false);
    });

    it("holds the pot it showed when the antes' events come a render after the new pot", () => {
        const { result, rerender } = renderHook(({ pot }) => usePotHeldForAntes(pot, key), { initialProps: { pot: 50 } });
        rerender({ pot: 200 });
        mockActed = antes();
        rerender({ pot: 200 });
        expect(result.current.value).toBe(50);
    });
});
