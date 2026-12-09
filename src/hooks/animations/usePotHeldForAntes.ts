import { useEffect, useRef, useState } from "react";
import { useGameEvents } from "../game/useGameEvents";
import { ANTE_LAND_MS, hasAnte } from "../../utils/chipMotion";
import { prefersReducedMotion } from "../../utils/motion";

/** How close, ms, a pot change and the antes' commit count as the same moment. */
const SAME_COMMIT_MS = 250;
/** How long the pot's landing swell is flagged, ms. */
const LANDED_MS = 400;

/**
 * The pot to show while antes are on their way (Dan, 12-08): the amount from
 * before the antes, until the chips reach the pot pill, then the new amount with
 * `landed` set briefly for the pot's swell. Without antes, or with reduced
 * motion, the live pot as it is.
 *
 * `keyOf` names what the pot shows, so a new object with the same amounts is not
 * a change.
 */
export function usePotHeldForAntes<T>(value: T, keyOf: (pot: T) => string): { value: T; landed: boolean } {
    const playerActed = useGameEvents("playerActed");
    const now = performance.now();
    const key = keyOf(value);
    const memo = useRef({ last: value, lastKey: key, before: value, changedAt: -Infinity, events: playerActed, held: value, holdUntil: 0 });
    const m = memo.current;

    if (key !== m.lastKey) {
        m.before = m.last;
        m.changedAt = now;
        m.lastKey = key;
    }
    m.last = value;
    if (playerActed !== m.events) {
        m.events = playerActed;
        if (hasAnte(playerActed.map(e => e.action)) && !prefersReducedMotion()) {
            // The pot may already carry the antes (same commit) — show what it was before them.
            m.held = now - m.changedAt < SAME_COMMIT_MS ? m.before : value;
            m.holdUntil = now + ANTE_LAND_MS;
        }
    }
    const holding = now < m.holdUntil;

    const [landed, setLanded] = useState(false);
    const [, release] = useState(0);
    const holdUntil = m.holdUntil;
    useEffect(() => {
        if (!holding) return;
        const timer = setTimeout(
            () => {
                release(n => n + 1);
                setLanded(true);
            },
            Math.max(0, holdUntil - performance.now())
        );
        return () => clearTimeout(timer);
    }, [holding, holdUntil]);
    useEffect(() => {
        if (!landed) return;
        const timer = setTimeout(() => setLanded(false), LANDED_MS);
        return () => clearTimeout(timer);
    }, [landed]);

    return { value: holding ? m.held : value, landed };
}
