import { hasElements, isString } from "./guards";

/** A club's message, in the player's language (the club service's player feed). */
export interface ClubMessage {
    id: string;
    kind: "dropdown" | "banner" | "poster" | "notice";
    club: string;
    text: string;
    headline: string | null;
    /** A poster's picture (block52-club#4); the service only sends web or inline images. */
    image?: string | null;
    /** A poster's place in the carousel, first is 1. */
    order?: number | null;
    jump: { type: "none" } | { type: "club" } | { type: "table"; gameId: string; name: string };
    sentAt: string;
    /** A banner: how many times it scrolls past (the Circle's promos.bannerPasses). */
    passes?: number;
    /** A drop-down: how many seconds it stays (promos.dropdownSeconds). */
    seconds?: number;
    /** A poster: every login, once a day, or only when it changes (promos.posterShow). Older services send none: only when it changes. */
    show?: PosterShow;
}

export type PosterShow = "login" | "daily" | "new";

/** How the lobby shows a banner or drop-down when the Circle hasn't said. */
export const DEFAULT_BANNER_PASSES = 4;
export const DEFAULT_DROPDOWN_SECONDS = 60;

/** A banner's passes and a drop-down's seconds, kept to the ranges the Circle console allows. */
export const bannerPasses = (m: ClubMessage): number =>
    Number.isFinite(m.passes) ? Math.min(20, Math.max(1, Math.round(m.passes as number))) : DEFAULT_BANNER_PASSES;
export const dropdownMs = (m: ClubMessage): number =>
    (Number.isFinite(m.seconds) ? Math.min(300, Math.max(5, Math.round(m.seconds as number))) : DEFAULT_DROPDOWN_SECONDS) * 1000;

const SEEN_KEY = "b52.club.messages.seen";
/** More than a day's messages at the highest daily limits. */
const SEEN_LIMIT = 300;

export function readSeenMessages(): string[] {
    try {
        const parsed: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
        return Array.isArray(parsed) ? parsed.filter((id): id is string => isString(id)) : [];
    } catch {
        return [];
    }
}

export function markMessageSeen(id: string): void {
    try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...readSeenMessages().filter(seen => seen !== id), id].slice(-SEEN_LIMIT)));
    } catch (err) {
        console.error("Could not remember a seen message:", err);
    }
}

/** The oldest message of this kind the player hasn't seen, so they arrive in the order sent. */
export function nextMessage(messages: ClubMessage[], kind: ClubMessage["kind"], seen: string[]): ClubMessage | null {
    const unseen = messages.filter(m => m.kind === kind && !seen.includes(m.id));
    if (!hasElements(unseen)) return null;
    return [...unseen].sort((a, b) => a.sentAt.localeCompare(b.sentAt))[0];
}

/** Where a message's button goes, or null when it has none. */
export function messageLink(message: ClubMessage): string | null {
    if (message.jump.type === "club") return `/club/${encodeURIComponent(message.club)}`;
    if (message.jump.type === "table") return `/table/${message.jump.gameId}`;
    return null;
}

const SESSION_POSTERS_KEY = "b52.club.posters.session";

/** The player's own calendar day, e.g. 2026-12-01. */
export const localDay = (now = new Date()): string =>
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

/** What marks a poster seen: once a day adds the day, so it comes back tomorrow. */
export const posterSeenKey = (m: ClubMessage, today = localDay()): string => (m.show === "daily" ? `${m.id}@${today}` : m.id);

/** Posters closed since this lobby was opened ("every login"). */
export function readSessionPosters(): string[] {
    try {
        const parsed: unknown = JSON.parse(sessionStorage.getItem(SESSION_POSTERS_KEY) ?? "[]");
        return Array.isArray(parsed) ? parsed.filter((id): id is string => isString(id)) : [];
    } catch {
        return [];
    }
}

/** Closing a poster: for this visit only (every login), today (once a day), or until it changes. */
export function markPosterSeen(m: ClubMessage): void {
    if (m.show !== "login") return markMessageSeen(posterSeenKey(m));
    try {
        sessionStorage.setItem(SESSION_POSTERS_KEY, JSON.stringify([...readSessionPosters().filter(id => id !== m.id), m.id].slice(-50)));
    } catch (err) {
        console.error("Could not remember a closed poster:", err);
    }
}

/** The posters to show when the lobby opens: up to 3 not yet closed, in the club's order (block52-club#4), as often as the Circle chose. */
export function nextPosters(messages: ClubMessage[], seen: string[], max = 3, sessionSeen: string[] = [], today = localDay()): ClubMessage[] {
    return messages
        .filter(m => m.kind === "poster" && !(m.show === "login" ? sessionSeen.includes(m.id) : seen.includes(posterSeenKey(m, today))))
        .sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.sentAt.localeCompare(b.sentAt))
        .slice(0, max);
}
