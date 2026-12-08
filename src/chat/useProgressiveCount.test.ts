import { act, renderHook } from "@testing-library/react";
import { useProgressiveCount } from "./useProgressiveCount";

describe("useProgressiveCount", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("shows the first few, then one more a frame up to the total", () => {
        const { result } = renderHook(() => useProgressiveCount(5, true, 2));
        expect(result.current).toBe(2);
        act(() => {
            jest.advanceTimersByTime(20);
        });
        expect(result.current).toBeGreaterThanOrEqual(3);
        act(() => {
            jest.advanceTimersByTime(500);
        });
        expect(result.current).toBe(5);
    });

    it("stays at the first few while inactive", () => {
        const { result } = renderHook(() => useProgressiveCount(5, false, 2));
        act(() => {
            jest.advanceTimersByTime(500);
        });
        expect(result.current).toBe(2);
    });

    it("never goes past the total", () => {
        const { result } = renderHook(() => useProgressiveCount(1, true, 3));
        expect(result.current).toBe(1);
    });

    it("starts over at the first few each time it turns on", () => {
        const { result, rerender } = renderHook(({ on }) => useProgressiveCount(5, on, 2), { initialProps: { on: true } });
        act(() => {
            jest.advanceTimersByTime(500);
        });
        expect(result.current).toBe(5);
        rerender({ on: false });
        rerender({ on: true });
        expect(result.current).toBe(2);
    });

    it("adds `step` at a time", () => {
        const { result } = renderHook(() => useProgressiveCount(10, true, 2, 4));
        act(() => {
            jest.advanceTimersByTime(20);
        });
        expect([6, 10]).toContain(result.current);
        act(() => {
            jest.advanceTimersByTime(500);
        });
        expect(result.current).toBe(10);
    });
});
