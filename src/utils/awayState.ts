/**
 * The away state of a tournament player (ui#1078, poker-vm#2857).
 *
 * The engine marks a Sit & Go or tournament player away once the clock is
 * called on them. They are still dealt in and still pay blinds; the engine
 * checks or folds for them as soon as the turn reaches them. They come back
 * with `im-back`, which the engine lists in their legal actions while away.
 *
 * Both answers are read straight from the chain's state: the screen never
 * decides for itself that someone is away.
 */
import { NonPlayerActionType, type LegalActionDTO, type PlayerDTO } from "@block52/poker-vm-sdk";

/** Whether the engine has this player marked away. */
export const isPlayerAway = (player: PlayerDTO | null | undefined): boolean => player?.away === true;

/** Whether the engine will accept `im-back` from the player these legal actions belong to. */
export const canComeBack = (legalActions: readonly LegalActionDTO[] | null | undefined): boolean =>
    (legalActions ?? []).some(action => action.action === NonPlayerActionType.IM_BACK);
