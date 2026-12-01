import { safeLook, socialLabel, tableStyleFor, tableStyleForLook } from "./clubLook";

describe("safeLook", () => {
    it("keeps the time check in range, and limits on unless switched off", () => {
        expect(safeLook({ realityCheckMinutes: 60, playerLimits: { deposit: true, loss: false } })).toMatchObject({ realityCheckMinutes: 60, playerLimits: { deposit: true, loss: false } });
        expect(safeLook({ realityCheckMinutes: 9999 })?.realityCheckMinutes).toBe(240);
        expect(safeLook({ realityCheckMinutes: -5 })?.realityCheckMinutes).toBe(0);
    });

    it("keeps a positive suggested deposit only", () => {
        expect(safeLook({ suggestedDeposit: 25 })?.suggestedDeposit).toBe(25);
        expect(safeLook({ suggestedDeposit: -1 })?.suggestedDeposit).toBe(0);
    });

    it("keeps what's safe", () => {
        expect(safeLook({ logo: "https://x.test/l.png", primaryColor: "#112233", accentColor: "#445566", felt: "dark", cardBack: "https://x.test/b.png", language: "es", socials: ["https://t.me/c"] })).toEqual({ theme: "block52", logo: "https://x.test/l.png", primaryColor: "#112233", accentColor: "#445566", felt: "dark", cardBack: "https://x.test/b.png", language: "es", socials: ["https://t.me/c"], realityCheckMinutes: 0, playerLimits: { deposit: true, loss: true }, radio: [], suggestedDeposit: 0, stickers: [] });
    });

    it("drops anything else", () => {
        const look = safeLook({ logo: "javascript:alert(1)", primaryColor: "red", felt: "<b>", cardBack: "javascript:alert(1)", socials: ["http://x.test", 'https://x.test/"x', "https://ok.test"] });
        expect(look).toMatchObject({ logo: null, primaryColor: null, felt: "classic", cardBack: "default", socials: ["https://ok.test"] });
    });

    it("keeps only the Circle's stickers with an https picture, a label and a plain id", () => {
        const look = safeLook({ stickers: [{ id: "ab12", label: " GG ", url: "https://img.test/gg.png" }, { id: "x\"><b>", label: "Bad id", url: "https://img.test/x.png" }, { id: "cd34", label: "Not https", url: "http://img.test/x.png" }, { id: "ef56", label: "", url: "https://img.test/x.png" }] as never });
        expect(look?.stickers).toEqual([{ id: "ab12", label: "GG", url: "https://img.test/gg.png" }]);
    });

    it("is nothing for an ordinary table", () => {
        expect(safeLook(null)).toBeNull();
    });
});

it("maps a felt to a table style", () => {
    expect(tableStyleFor("classic")).toBe("classic");
    expect(tableStyleFor("dark")).toBe("modern");
    expect(tableStyleFor("logo")).toBe("modern");
});

it("keeps the club theme", () => {
    expect(safeLook({ theme: "chipandachair", felt: "dark" })?.theme).toBe("chipandachair");
    expect(safeLook({ felt: "dark" })?.theme).toBe("block52");
});

it("starts a club table in its theme's skin, else its felt", () => {
    expect(tableStyleForLook({ theme: "chipandachair", felt: "classic" })).toBe("chipchair");
    expect(tableStyleForLook({ theme: "block52", felt: "classic" })).toBe("classic");
    // The Flagship site look puts Block52-themed club tables in the Flagship skin; themed skins stay.
    expect(tableStyleForLook({ theme: "block52", felt: "classic" }, "flagship")).toBe("flagship");
    expect(tableStyleForLook({ theme: "block52", felt: "dark" }, "traditional")).toBe("modern");
    expect(tableStyleForLook({ theme: "maison", felt: "classic" }, "flagship")).toBe("maison");
    expect(tableStyleForLook({ theme: "maison", felt: "dark" })).toBe("maison");
    expect(tableStyleForLook({ theme: "triplebarrel", felt: "dark" })).toBe("modern");
});

it("names social links", () => {
    expect(socialLabel("https://t.me/club")).toBe("Telegram");
    expect(socialLabel("https://x.com/club")).toBe("X");
    expect(socialLabel("https://discord.gg/abc")).toBe("Discord");
    expect(socialLabel("https://www.myclub.com/")).toBe("myclub.com");
});

describe("table radio stations", () => {
    it("keeps named https stations only, up to ten", () => {
        const look = safeLook({ radio: [{ name: "Lofi", url: "https://r.test/a" }, { name: "Bad", url: "http://r.test/b" }, { name: "", url: "https://r.test/c" }, ...Array.from({ length: 12 }, (_, i) => ({ name: `S${i}`, url: `https://r.test/${i}` }))] });
        expect(look?.radio[0]).toEqual({ name: "Lofi", url: "https://r.test/a" });
        expect(look?.radio).toHaveLength(10);
        expect(safeLook({})?.radio).toEqual([]);
    });
});
