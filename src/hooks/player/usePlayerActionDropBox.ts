import { useState, useEffect, useMemo, useRef } from "react";
import { useGameEvents } from "../game/useGameEvents";
import { ActionDTO, PlayerActionType, NonPlayerActionType } from "@block52/poker-vm-sdk";
import { formatDisplayAmount, formatForSitAndGo, formatUSDCToSimpleDollars } from "@block52/poker-ui-core/utils/numberUtils";
import { getStreetCommitTotalForAction } from "@block52/poker-ui-core/utils/raiseUtils";
import { isBlank, isEmpty } from "@block52/ui-sdk/helpers";
import { useClosingBetPresentation } from "./useClosingBetPresentation";

export interface PlayerActionDisplay {
  action: string;
  amount?: string;
  isVisible: boolean;
  isTextHiding: boolean;
  isAnimatingOut: boolean;
}

const SHOW_DURATION = 2000;
const EXIT_ANIMATION_DURATION = 500;

const HIDDEN: PlayerActionDisplay = {
  action: "",
  amount: "",
  isVisible: false,
  isTextHiding: false,
  isAnimatingOut: false
};

// Map action types to display text using the actual enum values
const ACTION_DISPLAY_MAP: Record<string, string> = {
  // Use PlayerActionType enum values
  [PlayerActionType.BET]: "BET",
  [PlayerActionType.CALL]: "CALL",
  [PlayerActionType.RAISE]: "RAISE",
  [PlayerActionType.FOLD]: "FOLD",
  [PlayerActionType.ALL_IN]: "ALL IN",
  [PlayerActionType.SMALL_BLIND]: "POST SB",
  [PlayerActionType.BIG_BLIND]: "POST BB",
  [PlayerActionType.CHECK]: "CHECK",
  [PlayerActionType.SHOW]: "SHOW",
  [PlayerActionType.MUCK]: "MUCK",
  [NonPlayerActionType.SIT_OUT]: "SITTING OUT",
  [NonPlayerActionType.SIT_IN]: "SIT IN",
  [NonPlayerActionType.TIME_BANK]: "TIME BANK",
  [NonPlayerActionType.IM_BACK]: "I'M BACK",

  // Non-player actions - we'll filter these out mostly
  "join": "JOINED",
  "leave": "LEFT",
  "deal": "DEAL",
  "new-hand": "NEW HAND",

  // Status indicators (for potential future use)
  "winner": "WINNER"
};

// Actions that should NOT trigger the display (too frequent/not relevant).
// A time-bank use is not a move: the seat's countdown must stay on screen, and
// the alarm clock on the pill already shows the bank is armed (ui#944).
// Nor does posting a blind, an ante or a missed blind (Dan, 12-08): the chips going
// out already show it, so a "POST BB" pill only doubles up.
const FILTERED_ACTIONS: string[] = [
  "join",
  "deal",
  "new-hand",
  NonPlayerActionType.TIME_BANK,
  PlayerActionType.SMALL_BLIND,
  PlayerActionType.BIG_BLIND,
  NonPlayerActionType.DEAD_SMALL_BLIND,
  NonPlayerActionType.ANTE,
  NonPlayerActionType.POST
];

/**
 * The word on a seat's action pill: CHECK, BET, CALL, RAISE, FOLD, ALL IN (Dan, 12-08).
 * No amount: the chips that go out in front of the seat already show it, so the pill
 * would only double up.
 */
export const actionBadgeWord = (action: string): string => ACTION_DISPLAY_MAP[action] || action.toUpperCase();

/** Whether a recorded action shows the action badge on its seat. */
export const showsActionBadge = (action: string): boolean => !FILTERED_ACTIONS.includes(action.toLowerCase());

// Format an action's amount for the badge under a player's avatar.
// Tournaments carry raw whole chips on the wire (e.g. "5" → " 5"); cash carries
// USDC micro-units (÷10^6, e.g. "5000000" → " $5.00"). Mirrors Chip.tsx's split
// so SNG amounts aren't mis-formatted as micro-USDC and shown as "$0.00" (#487).
export const formatActionAmount = (amount: string | undefined, isTournament: boolean): string => {
  if (isBlank(amount)) return "";

  const numeric = Number(amount);
  if (numeric === 0 || Number.isNaN(numeric)) return "";

  return isTournament ? ` ${formatForSitAndGo(numeric)}` : ` $${formatUSDCToSimpleDollars(amount)}`;
};

// Committing actions whose badge shows the STREET TOTAL, not the stack delta.
const STREET_TOTAL_ACTIONS: string[] = [PlayerActionType.BET, PlayerActionType.CALL, PlayerActionType.RAISE];

// Actions whose amounts are MONETARY (USDC micro-units) even in tournaments —
// join carries the buy-in, leave the stack/prize taken, top-up the purchase.
// Formatting them as chips labelled µUSDC as tournament chips (ui#660).
const MONETARY_ACTIONS: string[] = [NonPlayerActionType.JOIN, NonPlayerActionType.LEAVE, NonPlayerActionType.TOP_UP];

/**
 * Build the badge label + amount for an action (ui#638).
 *
 * The chain's `action.amount` is the stack delta — chips that left the stack on
 * that action. For BET / CALL / RAISE the badge instead shows the actor's total
 * committed this street (blind-aware), matching the action button ("RAISE TO
 * 600") and the chips in front of the seat: a raise-to-600 from the SB (100
 * posted) must not read "RAISE 500", and a call from the SB must not read as
 * its delta either. A raise is labelled "RAISE TO" to make the convention
 * explicit. All other actions keep the raw amount (blind posts ARE their total).
 *
 * Pure function — unit-tested directly, the hook just consumes it.
 */
export const getActionBadgeDisplay = (
  action: ActionDTO,
  previousActions: ActionDTO[],
  isTournament: boolean
): { action: string; amount: string } => {
  const baseLabel = ACTION_DISPLAY_MAP[action.action] || action.action.toUpperCase();

  if (!STREET_TOTAL_ACTIONS.includes(action.action)) {
    // Monetary actions format as USDC regardless of game format (ui#660).
    const asChips = isTournament && !MONETARY_ACTIONS.includes(action.action);
    return { action: baseLabel, amount: formatActionAmount(action.amount, asChips) };
  }

  const total = getStreetCommitTotalForAction(previousActions, action, isTournament);
  return {
    action: action.action === PlayerActionType.RAISE ? "RAISE TO" : baseLabel,
    amount: total > 0 ? ` ${formatDisplayAmount(total, isTournament)}` : ""
  };
};

/**
 * Drives the transient "action badge" under a player's avatar.
 *
 * Migrated to the WS Action Bus (Phase 3): new-action detection now reads the
 * committed item's `playerActed` events (via useGameEvents) instead of the old
 * `actionKey` string diffed against a ref. The bus derives one `playerActed` per
 * new action with a globally-monotonic index baseline, so a duplicate frame /
 * resubscribe / hand rollover no longer re-fires the badge, and there is no
 * per-hand reset logic to get wrong.
 *
 * Behavior preserved: only the GLOBALLY-newest action shows (a player's badge
 * hides the instant another player acts), filtered actions (join/deal/new-hand)
 * never show. Choreography: show for 2000ms, then the whole badge fades out
 * (500ms) — also when another player acts first, so it never vanishes mid-frame
 * (Dan, 12-08). `isTextHiding` stays in the return shape but is always false now:
 * the words leave with the pill, not before it.
 */
export const usePlayerActionDropBox = (seatIndex: number): PlayerActionDisplay => {
  // Newest actions committed this frame (index-ordered; last is globally newest).
  const playerActedEvents = useGameEvents("playerActed");
  const closing = useClosingBetPresentation();
  const closingAction = closing.phase === "off" ? undefined : closing.actionBySeat.get(seatIndex);
  // A blind that closed the street gets no pill either.
  const forced = closingAction && showsActionBadge(closingAction.action) ? closingAction : undefined;

  const [displayState, setDisplayState] = useState<PlayerActionDisplay>(HIDDEN);

  // All pending choreography timers, cleared on a new action / unmount.
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const heldClosingLabel = useRef(false);
  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };
  // Leave smoothly (Dan, 12-08): the whole pill, words and all, fades out
  // together and is gone after the exit animation. Never cut off mid-frame.
  const fadeOut = () => {
    clearTimers();
    setDisplayState(prev => (prev.isVisible && !prev.isAnimatingOut ? { ...prev, isAnimatingOut: true } : prev));
    timersRef.current.push(setTimeout(() => setDisplayState(prev => (prev.isVisible ? HIDDEN : prev)), EXIT_ANIMATION_DURATION));
  };

  // The globally-newest, non-filtered action on this commit (or null).
  const latestAction = useMemo(() => {
    if (isEmpty(playerActedEvents)) return null;
    const newest = playerActedEvents[playerActedEvents.length - 1].action;
    if (!showsActionBadge(newest.action)) return null;
    return newest;
  }, [playerActedEvents]);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    // The bet that closed the street stays labelled while its chips are in
    // front of the seat, including on later runout beats that emit no new action.
    if (forced) {
      heldClosingLabel.current = true;
      clearTimers();
      const badge = { action: actionBadgeWord(forced.action), amount: "" };
      setDisplayState({
        action: badge.action,
        amount: badge.amount,
        isVisible: true,
        isTextHiding: false,
        isAnimatingOut: false
      });
      return;
    }

    if (heldClosingLabel.current) {
      heldClosingLabel.current = false;
      fadeOut();
    }

    // No new action this commit (duplicate frame, no-op frame, or filtered): do
    // not disturb an in-progress badge — it follows its own timeout.
    if (!latestAction) return;

    // Someone else is now the newest actor: this seat's badge fades out.
    if (latestAction.seat !== seatIndex) {
      fadeOut();
      return;
    }

    // This seat performed the newest action — show it, then run the choreography.
    clearTimers();
    const badge = { action: actionBadgeWord(latestAction.action), amount: "" };
    setDisplayState({
      action: badge.action,
      amount: badge.amount,
      isVisible: true,
      isTextHiding: false,
      isAnimatingOut: false
    });

    timersRef.current.push(setTimeout(fadeOut, SHOW_DURATION));
  }, [latestAction, seatIndex, forced]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Cleanup timeouts on unmount
  useEffect(() => () => clearTimers(), []);

  return displayState;
};
