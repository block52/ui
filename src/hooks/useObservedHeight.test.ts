import { act, renderHook } from "@testing-library/react";
import { useObservedHeight } from "./useObservedHeight";

type Callback = () => void;
const observers: Array<{ cb: Callback; disconnect: jest.Mock }> = [];

beforeEach(() => {
    observers.length = 0;
    (global as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
        cb: Callback;
        disconnect = jest.fn();
        constructor(cb: Callback) {
            this.cb = cb;
            observers.push(this);
        }
        observe() {}
    };
});

const box = (height: number): HTMLElement => {
    const el = document.createElement("div");
    el.getBoundingClientRect = () => ({ height }) as DOMRect;
    return el;
};

describe("useObservedHeight", () => {
    it("is 0 before anything is attached", () => {
        const { result } = renderHook(() => useObservedHeight());
        expect(result.current[1]).toBe(0);
    });

    it("reads the height when attached and follows resizes", () => {
        const { result } = renderHook(() => useObservedHeight<HTMLElement>());
        let h = 47;
        const el = box(0);
        el.getBoundingClientRect = () => ({ height: h }) as DOMRect;
        act(() => result.current[0](el));
        expect(result.current[1]).toBe(47);
        h = 120;
        act(() => observers[0].cb());
        expect(result.current[1]).toBe(120);
    });

    it("goes back to 0 and stops watching when detached", () => {
        const { result } = renderHook(() => useObservedHeight<HTMLElement>());
        act(() => result.current[0](box(47)));
        act(() => result.current[0](null));
        expect(result.current[1]).toBe(0);
        expect(observers[0].disconnect).toHaveBeenCalled();
    });
});
