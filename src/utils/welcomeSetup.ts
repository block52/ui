/**
 * First-visit setup (Flagship look, Dzeezbtc/ui#100): who gets it, and the recovery words.
 */

import { hasContent } from "@block52/ui-sdk/helpers";

/** Set once a visitor has finished or skipped the setup; it is not offered again. */
export const WELCOME_SEEN_KEY = "b52.welcome.seen";

/** Set when the app makes a wallet on a first visit (block52/ui#377): that visitor gets the setup. */
export const WELCOME_PENDING_KEY = "b52.welcome.pending";

/**
 * Offer the setup to a visitor whose wallet the app has just made (pending), who is
 * not signed in with a club account and has not seen it. Players who already had a
 * wallet never get it.
 */
export const shouldOfferWelcome = (s: { pending: boolean; seen: boolean }): boolean => s.pending && !s.seen;

/** A recovery phrase as its words. */
export const phraseWords = (phrase: string): string[] => phrase.trim().split(/\s+/).filter(hasContent);
