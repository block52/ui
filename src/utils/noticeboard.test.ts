import { NoticeboardPost, noticeDate, noticeLink } from "./noticeboard";

const post = (over: Partial<NoticeboardPost>): NoticeboardPost => ({
    id: "n1",
    headline: null,
    text: "Friday schedule",
    image: null,
    jump: { type: "none" },
    at: "2026-12-01T09:00:00Z",
    ...over
});

describe("noticeboard posts", () => {
    it("link to a table, never back to the Circle they're already on", () => {
        expect(noticeLink(post({ jump: { type: "table", gameId: "0xabc", name: "NLH" } }))).toBe("/table/0xabc");
        expect(noticeLink(post({ jump: { type: "club" } }))).toBeNull();
        expect(noticeLink(post({}))).toBeNull();
    });
    it("show a short date, and nothing for a bad one", () => {
        expect(noticeDate("2026-12-01T09:00:00Z", "en")).toMatch(/Dec/);
        expect(noticeDate("not a date", "en")).toBe("");
    });
});
