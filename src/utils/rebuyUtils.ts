/**
 * Tournament rebuys on the bust/result modal (block52/ui#1021, poker-vm#2809).
 *
 * A busted tournament player buys back in through the SAME chain path as a late
 * entrant — `registerTournament(tournamentId)`. The engine admits a busted
 * re-entrant while the rebuy window is open and the player is under the cap, so
 * the chain is the authority on whether a rebuy is allowed: the UI offers the
 * button on an unpaid finish and shows the chain's own refusal if the window
 * has closed (mirroring how the modal already surfaces chain errors).
 *
 * Hiding the button when rebuys are off, or the window has closed, is a refinement
 * that turns on once the state DTO carries `reentries` / `rebuyUntilLevel` — the
 * SDK does not yet (ships with poker-vm#2827/#2854). Until then `rebuyOffered`
 * keys only on the finish being an unpaid (busted) one on a directed tournament
 * table, and the chain gates the rest.
 */
import { hasValue } from "@block52/ui-sdk/helpers";

export interface RebuyEligibilityInput {
    /** The tournament id to register the rebuy against; absent on a non-directed table. */
    tournamentId: string | undefined;
    /** The finisher's payout, as the chain string. "0" = unpaid, i.e. busted. */
    payout: string;
    /**
     * Whether the tournament allows rebuys at all, when known from the options
     * DTO (poker-vm#2809 `reentries > 0`). `undefined` = not yet carried by the
     * SDK, so the chain decides — offer the button and let it accept or refuse.
     */
    rebuysAllowed?: boolean;
}

/**
 * Whether to show the Rebuy button. A rebuy only makes sense for a busted
 * (unpaid) finisher on a directed tournament table; when the options tell us
 * rebuys are off, hide it, otherwise offer it and let the chain gate the window.
 */
export function rebuyOffered(input: RebuyEligibilityInput): boolean {
    if (!hasValue(input.tournamentId)) return false;
    if (input.payout !== "0") return false; // paid finishers don't rebuy
    if (input.rebuysAllowed === false) return false; // known-off; hide
    return true;
}
