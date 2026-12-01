import { ClubMessage, bannerPasses, dropdownMs, localDay, markMessageSeen, markPosterSeen, messageLink, nextMessage, nextPosters, posterSeenKey, readSeenMessages, readSessionPosters } from "./clubMessages";

const message = (over: Partial<ClubMessage>): ClubMessage => ({ id: "a", kind: "banner", club: "block52", text: "Hallo", headline: null, jump: { type: "none" }, sentAt: "2026-11-04T01:00:00Z", ...over });

describe("nextMessage", () => {
    const older = message({ id: "older", sentAt: "2026-11-04T01:00:00Z" });
    const newer = message({ id: "newer", sentAt: "2026-11-04T02:00:00Z" });

    it("takes the oldest unseen one", () => {
        expect(nextMessage([newer, older], "banner", [])?.id).toBe("older");
        expect(nextMessage([newer, older], "banner", ["older"])?.id).toBe("newer");
    });

    it("only looks at the kind asked for", () => {
        expect(nextMessage([older], "dropdown", [])).toBeNull();
    });

    it("is null when everything's been seen, or there's nothing", () => {
        expect(nextMessage([older], "banner", ["older"])).toBeNull();
        expect(nextMessage([], "banner", [])).toBeNull();
    });
});

describe("seen messages", () => {
    beforeEach(() => localStorage.clear());

    it("remembers them once each", () => {
        markMessageSeen("a");
        markMessageSeen("b");
        markMessageSeen("a");
        expect(readSeenMessages()).toEqual(["b", "a"]);
    });

    it("keeps only the latest 300", () => {
        for (let i = 0; i < 305; i++) markMessageSeen(`m${i}`);
        const seen = readSeenMessages();
        expect(seen).toHaveLength(300);
        expect(seen[0]).toBe("m5");
    });

    it("treats bad stored data as nothing seen", () => {
        localStorage.setItem("b52.club.messages.seen", "{not json");
        expect(readSeenMessages()).toEqual([]);
        localStorage.setItem("b52.club.messages.seen", '{"a":1}');
        expect(readSeenMessages()).toEqual([]);
    });
});

describe("messageLink", () => {
    it("links to the club or the table, or nowhere", () => {
        expect(messageLink(message({ jump: { type: "club" } }))).toBe("/club/block52");
        expect(messageLink(message({ jump: { type: "table", gameId: "0xabc", name: "x" } }))).toBe("/table/0xabc");
        expect(messageLink(message({}))).toBeNull();
    });
});

describe("nextPosters", () => {
    const poster = (id: string, order: number | null, sentAt = "2026-11-04T01:00:00Z") => message({ id, kind: "poster", order, sentAt });
    it("takes up to three unseen posters in the club's order", () => {
        const all = [poster("c", 3), poster("a", 1), poster("d", 4), poster("b", 2), message({ id: "x" })];
        expect(nextPosters(all, []).map(p => p.id)).toEqual(["a", "b", "c"]);
        expect(nextPosters(all, ["a"]).map(p => p.id)).toEqual(["b", "c", "d"]);
    });
    it("puts posters without a place last, oldest first", () => {
        expect(nextPosters([poster("late", null, "2026-11-04T03:00:00Z"), poster("early", null, "2026-11-04T02:00:00Z"), poster("first", 1)], []).map(p => p.id)).toEqual(["first", "early", "late"]);
    });
});

describe("how often posters show (promos.posterShow)", () => {
    const poster = (id: string, show?: ClubMessage["show"]) => message({ id, kind: "poster", order: 1, show });
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    it("only when they change: closed is closed", () => {
        markPosterSeen(poster("p", "new"));
        expect(nextPosters([poster("p", "new")], readSeenMessages(), 3, readSessionPosters())).toEqual([]);
    });

    it("once a day: closed today, back tomorrow", () => {
        const p = poster("p", "daily");
        markPosterSeen(p);
        const today = localDay();
        expect(posterSeenKey(p, today)).toBe(`p@${today}`);
        expect(nextPosters([p], readSeenMessages(), 3, [], today)).toEqual([]);
        expect(nextPosters([p], readSeenMessages(), 3, [], "2999-01-01").map(x => x.id)).toEqual(["p"]);
    });

    it("every login: closed for this visit only", () => {
        const p = poster("p", "login");
        markPosterSeen(p);
        expect(readSeenMessages()).toEqual([]);
        expect(nextPosters([p], [], 3, readSessionPosters())).toEqual([]);
        sessionStorage.clear();
        expect(nextPosters([p], [], 3, readSessionPosters()).map(x => x.id)).toEqual(["p"]);
    });

    it("an older service that doesn't say: only when they change", () => {
        markPosterSeen(poster("p"));
        expect(readSeenMessages()).toEqual(["p"]);
    });
});

describe("banner passes and drop-down seconds", () => {
    it("follow the Circle, in range, with the old defaults when it doesn't say", () => {
        expect(bannerPasses(message({ passes: 2 }))).toBe(2);
        expect(bannerPasses(message({ passes: 99 }))).toBe(20);
        expect(bannerPasses(message({}))).toBe(4);
        expect(dropdownMs(message({ kind: "dropdown", seconds: 15 }))).toBe(15_000);
        expect(dropdownMs(message({ kind: "dropdown", seconds: 1 }))).toBe(5_000);
        expect(dropdownMs(message({ kind: "dropdown" }))).toBe(60_000);
    });
});
