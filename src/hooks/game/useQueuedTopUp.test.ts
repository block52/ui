import { act, renderHook, waitFor } from "@testing-library/react";
import { useQueuedTopUp, type UseQueuedTopUpArgs } from "./useQueuedTopUp";

const base = (over: Partial<UseQueuedTopUpArgs> = {}): UseQueuedTopUpArgs => ({
    canTopUpNow: false,
    stack: "20000000", // $20
    maxBuyIn: "50000000", // $50
    wallet: "100000000", // $100
    topUp: jest.fn().mockResolvedValue(undefined),
    ...over
});

describe("useQueuedTopUp (ui#1031)", () => {
    it("holds a top-up asked for mid-hand and sends it once TOP_UP is offered", async () => {
        const args = base();
        const onSent = jest.fn();
        const { result, rerender } = renderHook(props => useQueuedTopUp(props), { initialProps: { ...args, onSent } });
        act(() => result.current.queue(10_000_000n));
        expect(result.current.queued).toBe(10_000_000n);
        expect(args.topUp).not.toHaveBeenCalled();

        rerender({ ...args, onSent, canTopUpNow: true });
        expect(args.topUp).toHaveBeenCalledWith("10000000");
        expect(result.current.queued).toBeNull();
        await waitFor(() => expect(onSent).toHaveBeenCalledTimes(1));
    });

    it("cuts the amount so the stack never passes the max buy-in", () => {
        const args = base({ stack: "45000000" }); // $45, room for $5
        const { result, rerender } = renderHook(props => useQueuedTopUp(props), { initialProps: args });
        act(() => result.current.queue(30_000_000n));
        rerender({ ...args, canTopUpNow: true });
        expect(args.topUp).toHaveBeenCalledWith("5000000");
    });

    it("sends nothing when the player won back to the max meanwhile", () => {
        const args = base();
        const { result, rerender } = renderHook(props => useQueuedTopUp(props), { initialProps: args });
        act(() => result.current.queue(10_000_000n));
        rerender({ ...args, stack: "50000000", canTopUpNow: true });
        expect(args.topUp).not.toHaveBeenCalled();
        expect(result.current.queued).toBeNull();
    });

    it("cancel drops the queued top-up", () => {
        const args = base();
        const { result, rerender } = renderHook(props => useQueuedTopUp(props), { initialProps: args });
        act(() => result.current.queue(10_000_000n));
        act(() => result.current.cancel());
        rerender({ ...args, canTopUpNow: true });
        expect(args.topUp).not.toHaveBeenCalled();
    });
});
