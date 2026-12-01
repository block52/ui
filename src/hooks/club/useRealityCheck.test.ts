import { act, renderHook } from "@testing-library/react";
import { useRealityCheck } from "./useRealityCheck";

describe("useRealityCheck", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("opens every N minutes while seated, counting from sitting down", () => {
        const { result } = renderHook(({ stack }) => useRealityCheck(60, stack), { initialProps: { stack: "10000000" as string | null } });
        expect(result.current.open).toBe(false);
        expect(result.current.startStack).toBe("10000000");
        act(() => jest.advanceTimersByTime(59 * 60_000));
        expect(result.current.open).toBe(false);
        act(() => jest.advanceTimersByTime(60_000));
        expect(result.current.open).toBe(true);
        act(() => result.current.dismiss());
        expect(result.current.open).toBe(false);
        act(() => jest.advanceTimersByTime(60 * 60_000));
        expect(result.current.open).toBe(true);
    });

    it("never opens when the club turned it off", () => {
        const { result } = renderHook(() => useRealityCheck(0, "10000000"));
        act(() => jest.advanceTimersByTime(10 * 60 * 60_000));
        expect(result.current.open).toBe(false);
    });

    it("resets when the player leaves the table", () => {
        const { result, rerender } = renderHook(({ stack }) => useRealityCheck(60, stack), { initialProps: { stack: "10000000" as string | null } });
        act(() => jest.advanceTimersByTime(30 * 60_000));
        rerender({ stack: null });
        expect(result.current.seatedAt).toBeNull();
        rerender({ stack: "5000000" });
        expect(result.current.startStack).toBe("5000000");
        act(() => jest.advanceTimersByTime(45 * 60_000));
        expect(result.current.open).toBe(false);
    });
});
