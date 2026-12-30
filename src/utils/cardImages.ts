/**
 * Card image URL utility
 *
 * Card faces and the bundled backs come from @block52/poker-ui-components — the single
 * source both apps render (ui#1083) — so gameplay-critical art is never blocked on a
 * third-party CDN. Non-critical assets (chips, sounds, dealer button) are served from
 * jsDelivr — a real edge CDN backed by the block52/cards GitHub repo — rather than
 * raw.githubusercontent.com, which is not a CDN and has rate limits / intermittent 5xx.
 */

import { BLOCKCHAIN_POKER_CARD_BACK } from "./tableStyle";
import {
    CARD_CODES,
    getCardBackUrl as sharedCardBackUrl,
    getCardImageUrl as sharedCardImageUrl
} from "@block52/poker-ui-components";

const CDN_BASE = "https://cdn.jsdelivr.net/gh/block52/cards@main";


/**
 * Available card back styles
 */
export type CardBackStyle = "default" | "block52" | "custom" | string;

/**
 * Get the URL for a chip image by path under chips/ (e.g. "marble/25chip.webp", "chip.svg")
 */
export function getChipImageUrl(file: string): string {
    return `${CDN_BASE}/chips/${file}`;
}

/**
 * Get the URL for the generic chip image (chip.svg)
 */
export function getGenericChipImageUrl(): string {
    return `${CDN_BASE}/chips/chip.svg`;
}

/**
 * Get the URL for a sound file by filename (e.g. "chip-notification.mp3")
 */
export function getSoundUrl(file: string): string {
    return `${CDN_BASE}/sounds/${file}`;
}

/**
 * Get the URL for the dealer button image (marble set, matches the chips — see ui#776)
 */
export function getDealerImageUrl(): string {
    return `${CDN_BASE}/chips/marble/dealer.webp`;
}

/**
 * Get the URL for a card image
 * @param cardCode - The card code (e.g., "AS" for Ace of Spades, "TC" for Ten of Clubs)
 * @returns Bundled URL for the card SVG, or the default card back for empty / unknown codes
 */
export function getCardImageUrl(cardCode: string): string {
    return sharedCardImageUrl(cardCode);
}

/**
 * Get the URL for the card back image
 * @param style - The card back style to use (default, block52, legacy, custom, or a custom URL)
 */
export function getCardBackUrl(style?: CardBackStyle): string {
    if (style === "blockchainpoker") {
        return BLOCKCHAIN_POKER_CARD_BACK;
    }
    return sharedCardBackUrl(style);
}

/**
 * Preload card images for better UX. With bundled assets the browser will warm
 * its cache for the hashed URLs, which keeps deal-time renders snappy.
 */
export function preloadCardImages(cardCodes: string[]): void {
    cardCodes.forEach(code => {
        const img = new Image();
        img.src = getCardImageUrl(code);
    });
}

/**
 * Preload all card images (52 cards + back)
 */
export function preloadAllCards(): void {
    preloadCardImages([...CARD_CODES]);
    const back = new Image();
    back.src = sharedCardBackUrl();
}
