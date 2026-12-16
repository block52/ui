import { renderHook } from "@testing-library/react";
import { useMiniReplay } from "./useMiniReplay";

describe("useMiniReplay", () => {
    afterEach(() => {
        delete document.documentElement.dataset.miniReplay;
    });

    it("marks the document while active and clears it on unmount", () => {
        const { unmount } = renderHook(() => useMiniReplay(true, 0, jest.fn()));
        expect(document.documentElement.dataset.miniReplay).toBe("1");
        unmount();
        expect(document.documentElement.dataset.miniReplay).toBeUndefined();
    });

    it("does nothing when not active", () => {
        const play = jest.fn();
        renderHook(() => useMiniReplay(false, 10, play));
        expect(document.documentElement.dataset.miniReplay).toBeUndefined();
        expect(play).not.toHaveBeenCalled();
    });

    it("plays once when the steps load, not again on later renders", () => {
        const play = jest.fn();
        const { rerender } = renderHook(({ steps }) => useMiniReplay(true, steps, play), { initialProps: { steps: 0 } });
        expect(play).not.toHaveBeenCalled();
        rerender({ steps: 12 });
        expect(play).toHaveBeenCalledTimes(1);
        rerender({ steps: 13 });
        expect(play).toHaveBeenCalledTimes(1);
    });
});
