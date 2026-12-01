/**
 * Buy with card (Circle setting cashier.onRamp): a player without crypto buys USDC with a card on the Circle's
 * provider's own page (MoonPay, Transak or Ramp), into their own Ethereum wallet, then deposits it as usual.
 * The Circle uses its own account with the provider; Block52 holds none. The Circle service builds the link.
 */

export interface OnRampAvailability {
    available: boolean;
    provider?: string;
    providerName?: string;
    sandbox?: boolean;
    reason?: string;
}

export interface OnRampPage extends OnRampAvailability {
    url?: string;
    next?: string;
}

/** An Ethereum address: 0x and 40 hex characters. */
export const isEthAddress = (s: string): boolean => /^0x[0-9a-fA-F]{40}$/.test(s.trim());

/** Whether the Circle's page should offer the button. */
export const showBuyWithCard = (a: OnRampAvailability | null): a is OnRampAvailability & { providerName: string } => !!a && a.available && !!a.providerName;

/** Where the provider sends the player back to: this Circle's page in the lobby. */
export const returnUrlFor = (origin: string, handle: string): string => `${origin}/club/${encodeURIComponent(handle)}`;
