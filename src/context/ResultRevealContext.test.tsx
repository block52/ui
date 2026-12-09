import React from "react";
import { renderHook } from "@testing-library/react";
import { ResultRevealContext, useResultReveal } from "./ResultRevealContext";

describe("useResultReveal", () => {
    it("lets live play show the result", () => {
        expect(renderHook(() => useResultReveal()).result.current).toBe(true);
    });
    it("holds the result back while a replay is before its last step", () => {
        const wrapper = ({ children }: { children: React.ReactNode }) => <ResultRevealContext.Provider value={false}>{children}</ResultRevealContext.Provider>;
        expect(renderHook(() => useResultReveal(), { wrapper }).result.current).toBe(false);
    });
});
