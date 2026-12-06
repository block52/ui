import { useCallback, useEffect, useRef, useState } from "react";
import { parseMicroToBigInt } from "@block52/poker-ui-core/constants/currency";
import { queuedTopUpMicro } from "../../utils/topUpUtils";
import { isNullish } from "@block52/ui-sdk/helpers";

export interface UseQueuedTopUpArgs {
    /** The engine offers TOP_UP right now (seated and out of the hand). */
    canTopUpNow: boolean;
    /** Micro-unit strings, as the table has them. */
    stack: string;
    maxBuyIn: string;
    wallet: string;
    /** Sends the top-up (micro-units). */
    topUp: (amountMicro: string) => Promise<unknown>;
    /** Called after a queued top-up is sent (to refresh the wallet). */
    onSent?: () => void;
}

/**
 * Top-up asked for mid-hand (ui#1031). The engine only takes a top-up once the
 * player is out of the hand, so a top-up asked for during it waits here and is
 * sent the moment TOP_UP is offered (they folded, or the hand ended), in time
 * for the next deal. The amount is cut then so the stack never passes the max.
 */
export const useQueuedTopUp = ({ canTopUpNow, stack, maxBuyIn, wallet, topUp, onSent }: UseQueuedTopUpArgs) => {
    const [queued, setQueued] = useState<bigint | null>(null);
    const sending = useRef(false);

    useEffect(() => {
        if (!canTopUpNow || isNullish(queued) || sending.current) return;
        const amount = queuedTopUpMicro(queued, parseMicroToBigInt(stack), parseMicroToBigInt(maxBuyIn), parseMicroToBigInt(wallet));
        setQueued(null);
        if (amount <= 0n) return;
        sending.current = true;
        topUp(amount.toString())
            .then(() => onSent?.())
            .catch(err => console.error("Queued top-up failed:", err))
            .finally(() => {
                sending.current = false;
            });
    }, [canTopUpNow, queued, stack, maxBuyIn, wallet, topUp, onSent]);

    const queue = useCallback((amountMicro: bigint) => setQueued(amountMicro), []);
    const cancel = useCallback(() => setQueued(null), []);

    return { queued, queue, cancel };
};
