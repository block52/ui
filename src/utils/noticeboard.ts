import type { ClubMessage } from "./clubMessages";

/** A post on a Circle's noticeboard (the club service's GET /public/clubs/:handle/noticeboard, promos.noticeboard). */
export interface NoticeboardPost {
    id: string;
    headline: string | null;
    text: string;
    /** Only web or inline images; the service drops anything else. */
    image: string | null;
    jump: ClubMessage["jump"];
    at: string;
}

/** Where a post's link goes, or null. A post is always on its own Circle's page, so "the Circle" needs no link. */
export function noticeLink(post: NoticeboardPost): string | null {
    return post.jump.type === "table" ? `/table/${post.jump.gameId}` : null;
}

/** "1 Dec", in the player's language. */
export const noticeDate = (iso: string, locale?: string): string => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(locale, { day: "numeric", month: "short" });
};
