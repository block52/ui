import { renderHook, act } from "@testing-library/react";
import { useFeltLogoCentre } from "./useFeltLogoCentre";

describe("useFeltLogoCentre", () => {
    afterEach(() => {
        document.body.innerHTML = "";
        jest.useRealTimers();
    });

    const addLogo = (className: string, rect: Partial<DOMRect>) => {
        const el = document.createElement("span");
        el.className = className;
        el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0, ...rect }) as DOMRect;
        document.body.appendChild(el);
    };

    it("finds the middle of the flagship wordmark", () => {
        addLogo("fs-wordmark", { left: 465, top: 500, width: 270, height: 58 });
        const { result } = renderHook(() => useFeltLogoCentre(true));
        expect(result.current).toEqual({ x: 600, y: 529 });
    });

    it("is null when not active or nothing is drawn", () => {
        addLogo("fs-wordmark", { left: 465, top: 500, width: 270, height: 58 });
        expect(renderHook(() => useFeltLogoCentre(false)).result.current).toBeNull();
        document.body.innerHTML = "";
        expect(renderHook(() => useFeltLogoCentre(true)).result.current).toBeNull();
    });

    it("picks the logo up once the table draws it", () => {
        jest.useFakeTimers();
        const { result } = renderHook(() => useFeltLogoCentre(true));
        expect(result.current).toBeNull();
        addLogo("table-logo", { left: 100, top: 100, width: 200, height: 100 });
        act(() => {
            jest.advanceTimersByTime(500);
        });
        expect(result.current).toEqual({ x: 200, y: 150 });
    });
});
