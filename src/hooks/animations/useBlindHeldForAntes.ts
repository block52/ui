import { useEffect, useState } from "react";
import { useGameData } from "../../context/gameState/GameDataContext";
import { useGameEvents } from "../game/useGameEvents";
import { blindHold, hasAnte } from "../../utils/chipMotion";
import { prefersReducedMotion } from "../../utils/motion";
import { isNullish } from "@block52/ui-sdk/helpers";

/** When each hand's antes arrived on this table (performance.now()), by hand number. Shared by every seat. */
const antesSeenAt = new Map<number, number>();

/**
 * True while this seat's blind is kept off the felt so the antes go first (Dan,
 * 12-08): every seat's ante slides out and into the pot, then the small blind
 * slides out, then the big blind. Off with reduced motion.
 */
export function useBlindHeldForAntes(seatIndex: number): boolean {
    const { gameState } = useGameData();
    const playerActed = useGameEvents("playerActed");
    const hand = gameState?.handNumber ?? -1;
    // The first seat to see this commit records when the antes arrived; the rest read it.
    if (hasAnte(playerActed.map(e => e.action)) && !antesSeenAt.has(hand)) {
        antesSeenAt.set(hand, performance.now());
        if (antesSeenAt.size > 20) antesSeenAt.delete(antesSeenAt.keys().next().value as number);
    }
    const ante = gameState?.gameOptions?.ante;
    const { held, releaseAt } = blindHold({
        seat: seatIndex,
        anteExpected: !!ante && Number(ante) > 0,
        round: gameState?.round,
        actions: gameState?.previousActions ?? [],
        antesAt: antesSeenAt.get(hand) ?? null,
        now: performance.now()
    });

    // Re-render when the blind is due out.
    const [, tick] = useState(0);
    useEffect(() => {
        if (!held || isNullish(releaseAt)) return;
        const timer = setTimeout(() => tick(n => n + 1), Math.max(0, releaseAt - performance.now()) + 5);
        return () => clearTimeout(timer);
    }, [held, releaseAt]);

    return held && !prefersReducedMotion();
}
