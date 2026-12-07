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
 * The button is hidden when the tournament's options say rebuys are off
 * (`reentries === 0`); otherwise it shows on a busted finish and the chain gates
 * the window. `rebuysAllowedFrom` reads `reentries` off the tournament options
 * (SDK 1.28.0, poker-vm#2809); the options are typed loosely because
 * poker-ui-core's TournamentOptionsDTO has not been republished with the field.
 */
import { hasValue, isNumber } from "@block52/ui-sdk/helpers";

/** Whether the tournament allows rebuys, from its options' `reentries` (> 0 = on). undefined when the field is absent, so the chain decides. */
export function rebuysAllowedFrom(options: { reentries?: number } | null | undefined): boolean | undefined {
    if (!hasValue(options) || !isNumber(options.reentries)) return undefined;
    return options.reentries > 0;
}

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
