import { __resetChatForTests, getChatMessages, pushChatMessage } from "./chatBus";
import { CIRCLE_PACK_ID, findSticker, getCirclePack, setCircleStickers, subscribeCirclePack } from "./stickers";

/** The Circle's own sticker pack (block52-club chat.clubStickerPack, block52-chat#10). */
afterEach(() => {
    setCircleStickers("", []);
    __resetChatForTests();
});

describe("Circle sticker pack", () => {
    it("adds the Circle's stickers as a pack named after it, drawn from their pictures", () => {
        setCircleStickers("River Rats", [{ id: "ab12", label: "GG", url: "https://img.test/gg.png" }]);
        expect(getCirclePack().name).toBe("River Rats");
        expect(findSticker("circle-ab12")).toMatchObject({ label: "GG", art: "https://img.test/gg.png", pack: CIRCLE_PACK_ID });
    });

    it("shows another player's Circle sticker, and only at that Circle's table", () => {
        setCircleStickers("River Rats", [{ id: "ab12", label: "GG", url: "https://img.test/gg.png" }]);
        pushChatMessage({ from: "b521x", text: "GG", sticker: "circle-ab12", ts: 1, mine: false });
        expect(getChatMessages()[0].sticker).toBe("circle-ab12");
        setCircleStickers("", []);
        expect(findSticker("circle-ab12")).toBeUndefined();
        pushChatMessage({ from: "b521x", text: "GG", sticker: "circle-ab12", ts: 2, mine: false });
        expect(getChatMessages()[1].sticker).toBeUndefined();
    });

    it("tells the chat box when the pack changes", () => {
        const seen = jest.fn();
        const off = subscribeCirclePack(seen);
        setCircleStickers("River Rats", []);
        off();
        setCircleStickers("Other", []);
        expect(seen).toHaveBeenCalledTimes(1);
    });
});
