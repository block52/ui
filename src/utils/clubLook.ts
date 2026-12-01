import { isNumber, isString } from "./guards";
import { TableStyle, skinForTheme } from "./tableStyle";
import type { SiteLook } from "./siteLook";
/** How a club looks to players (block52-club#39), as the club service sends it. */
export interface ClubLook {
    /** The club's theme (setting profile.theme), e.g. "block52" or "chipandachair". */
    theme: string;
    logo: string | null;
    primaryColor: string | null;
    accentColor: string | null;
    felt: string;
    cardBack: string;
    language: string;
    socials: string[];
    /** Table radio stations the club chose (block52-club#46). */
    radio: { name: string; url: string }[];
    /** Responsible gaming: a time check every this many minutes at the club's tables, 0 = off. */
    realityCheckMinutes: number;
    /** Which limits the club lets players set themselves. */
    playerLimits: { deposit: boolean; loss: boolean };
    /** Suggested first deposit in dollars (Circle setting cashier.minDeposit), 0 = none. */
    suggestedDeposit: number;
    /** The Circle's own chat stickers, when its pack is on (block52-club chat.clubStickerPack). */
    stickers: { id: string; label: string; url: string }[];
    /** The Circle's name, when the look came with its table (names its sticker pack). */
    clubName?: string;
}

/**
 * The service only passes https links and real colours, but these go straight
 * into the page, so the lobby checks again rather than trust another server.
 */
const isHttps = (v: unknown): v is string => isString(v) && /^https:\/\/[^\s"'<>]+$/.test(v);
const isColor = (v: unknown): v is string => isString(v) && /^#[0-9a-fA-F]{6}$/.test(v);

export function safeLook(raw: Partial<ClubLook> | null | undefined): ClubLook | null {
    if (!raw) return null;
    const named = raw.cardBack === "default" || raw.cardBack === "block52" || raw.cardBack === "custom" || raw.cardBack === "legacy";
    return {
        logo: isHttps(raw.logo) ? raw.logo : null,
        primaryColor: isColor(raw.primaryColor) ? raw.primaryColor : null,
        accentColor: isColor(raw.accentColor) ? raw.accentColor : null,
        theme: isString(raw.theme) ? raw.theme : "block52",
        felt: raw.felt === "dark" || raw.felt === "logo" ? raw.felt : "classic",
        cardBack: named || isHttps(raw.cardBack) ? (raw.cardBack as string) : "default",
        language: isString(raw.language) ? raw.language : "en",
        socials: Array.isArray(raw.socials) ? raw.socials.filter(isHttps) : [],
        realityCheckMinutes: isNumber(raw.realityCheckMinutes) && Number.isFinite(raw.realityCheckMinutes) ? Math.min(240, Math.max(0, Math.round(raw.realityCheckMinutes))) : 0,
        playerLimits: { deposit: raw.playerLimits?.deposit !== false, loss: raw.playerLimits?.loss !== false },
        suggestedDeposit: isNumber(raw.suggestedDeposit) && raw.suggestedDeposit > 0 ? Math.round(raw.suggestedDeposit * 100) / 100 : 0,
        radio: Array.isArray(raw.radio) ? raw.radio.filter(s => s && isString(s.name) && s.name.trim() && isHttps(s.url)).slice(0, 10).map(s => ({ name: s.name.slice(0, 40), url: s.url })) : [],
        stickers: Array.isArray(raw.stickers)
            ? raw.stickers
                  .filter(s => s && isString(s.id) && /^[0-9a-f]{1,32}$/.test(s.id) && isString(s.label) && s.label.trim() && isHttps(s.url))
                  .slice(0, 24)
                  .map(s => ({ id: s.id, label: s.label.trim().slice(0, 32), url: s.url }))
            : []
    };
}

/** The table style a club's felt choice maps to. A player can still switch it themselves. */
export const tableStyleFor = (felt: string): "classic" | "modern" => (felt === "classic" ? "classic" : "modern");

/**
 * The table style a club table starts in: the club theme's own skin when it has
 * one (Chip and a Chair, Bad Beat, Maison 52). Otherwise Flagship in the Flagship
 * site look, or whatever its felt choice maps to in the Traditional look.
 * A player can still switch it themselves.
 */
export const tableStyleForLook = (look: Pick<ClubLook, "theme" | "felt">, siteLook: SiteLook = "traditional"): TableStyle =>
    skinForTheme(look.theme) ?? (siteLook === "flagship" ? "flagship" : tableStyleFor(look.felt));

/** A social link's short name, from its address. */
export const socialLabel = (url: string): string => {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host === "t.me" || host.endsWith("telegram.org")) return "Telegram";
    if (host === "x.com" || host === "twitter.com") return "X";
    if (host.endsWith("discord.gg") || host.endsWith("discord.com")) return "Discord";
    return host;
};
